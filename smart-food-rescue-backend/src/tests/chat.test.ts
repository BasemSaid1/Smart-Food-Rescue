import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import chatService from "../Modules/Chat/chat.service";
import { ChatMessageModel } from "../DB/Models/message.model";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import { RoleEnum, VerificationStatusEnum } from "../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import {
  errorMessageOf,
  errorStatus,
  fakeReq,
  fakeRes,
  testDbUri,
} from "./helpers";

const TEST_URI = testDbUri("chat");
const HOUR = 60 * 60 * 1000;

before(async () => {
  await mongoose.connect(TEST_URI);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    DonationModel.deleteMany({}),
    RequestModel.deleteMany({}),
    ChatMessageModel.deleteMany({}),
  ]);
});

const makeDonor = async () =>
  UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `donor-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Donor,
  });

const makeCharity = async () =>
  UserModel.create({
    firstName: "Charity",
    lastName: "One",
    email: `charity-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Charity,
    organizationName: "Test Food Bank",
    capacityKg: 100,
    acceptedCategories: [FoodCategoryEnum.Cooked],
    verificationStatus: VerificationStatusEnum.Approved,
  });

const makeRequest = async (
  donorId: Types.ObjectId,
  charityId: Types.ObjectId,
  status: RequestStatusEnum = RequestStatusEnum.Pending,
) => {
  const donation = await DonationModel.create({
    title: "Cooked rice",
    description: "rice from tonight",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 31.23 },
    preparedAt: new Date(Date.now() - 2 * HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + 6 * HOUR),
    createdBy: donorId,
    status:
      status === RequestStatusEnum.Pending
        ? DonationStatusEnum.Available
        : DonationStatusEnum.Reserved,
    ...(status === RequestStatusEnum.Pending
      ? {}
      : { acceptedBy: charityId }),
  });

  return RequestModel.create({
    donationId: donation._id,
    charityId,
    donorId,
    status,
    timeline: [{ status, at: new Date() }],
  });
};

const send = async (
  user: { _id: Types.ObjectId; role: RoleEnum },
  requestId: Types.ObjectId,
  body: string,
) => {
  const { res, out } = fakeRes();
  await chatService.sendMessage(
    fakeReq({ params: { requestId: requestId.toString() }, body: { body }, user }),
    res,
  );
  return out;
};

const list = async (
  user: { _id: Types.ObjectId; role: RoleEnum },
  requestId: Types.ObjectId,
  query: Record<string, string> = {},
) => {
  const { res, out } = fakeRes();
  await chatService.listMessages(
    fakeReq({
      params: { requestId: requestId.toString() },
      query,
      user,
    }),
    res,
  );
  return out;
};

const read = async (
  user: { _id: Types.ObjectId; role: RoleEnum },
  requestId: Types.ObjectId,
) => {
  const { res, out } = fakeRes();
  await chatService.markRead(
    fakeReq({ params: { requestId: requestId.toString() }, user }),
    res,
  );
  return out;
};

test("the two sides of a request can talk, and only them", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const outsider = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const sent = await send(charity, request._id, "  I can collect at 6 pm  ");
  assert.equal(sent.status, 201);

  const stored = await ChatMessageModel.find({ requestId: request._id }).lean();
  assert.equal(stored.length, 1);
  assert.equal(stored[0]?.body, "I can collect at 6 pm");

  const donorView = await list(donor, request._id);
  assert.equal(donorView.status, 200);

  await assert.rejects(
    () => list(outsider, request._id),
    (error: unknown) => errorStatus(error) === 403,
  );
});

test("the recipient sees one unread message until they read it", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  await send(charity, request._id, "Is the food still warm?");

  const before = await list(donor, request._id);
  const payload = before.body as { data: { unread: number } };
  assert.equal(payload.data.unread, 1);

  const marked = await read(donor, request._id);
  assert.equal((marked.body as { data: { marked: number } }).data.marked, 1);

  const after = await list(donor, request._id);
  assert.equal((after.body as { data: { unread: number } }).data.unread, 0);

  // المرسل مش بيعمل لنفسه رسالة غير مقروءة
  const senderView = await list(charity, request._id);
  assert.equal((senderView.body as { data: { unread: number } }).data.unread, 0);
});

test("unread summary groups the count per request", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const first = await makeRequest(donor._id, charity._id);
  const second = await makeRequest(donor._id, charity._id);

  await send(charity, first._id, "first");
  await send(charity, first._id, "second");
  await send(charity, second._id, "third");

  const { res, out } = fakeRes();
  await chatService.unreadSummary(fakeReq({ user: donor }), res);

  const data = (out.body as { data: { unread: number; byRequest: Record<string, number> } })
    .data;

  assert.equal(data.unread, 3);
  assert.equal(data.byRequest[first._id.toString()], 2);
  assert.equal(data.byRequest[second._id.toString()], 1);
});

test("a closed request keeps its history but refuses new messages", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  await send(charity, request._id, "on my way");
  await RequestModel.updateOne(
    { _id: request._id },
    { $set: { status: RequestStatusEnum.Delivered } },
  );

  const history = await list(donor, request._id);
  const data = history.body as {
    data: { messages: unknown[]; canSend: boolean };
  };
  assert.equal(data.data.messages.length, 1);
  assert.equal(data.data.canSend, false);

  await assert.rejects(
    () => send(donor, request._id, "thanks"),
    (error: unknown) =>
      errorStatus(error) === 400 &&
      /closed/.test(errorMessageOf(error)),
  );
});

test("empty and oversized messages are refused", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  await assert.rejects(
    () => send(charity, request._id, "   "),
    (error: unknown) => errorStatus(error) === 400,
  );

  await assert.rejects(
    () => send(charity, request._id, "x".repeat(1001)),
    (error: unknown) => errorStatus(error) === 400,
  );

  assert.equal(await ChatMessageModel.countDocuments({}), 0);
});

test("the history comes oldest first and pages with before", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const base = Date.now() - 60 * 60 * 1000;

  await ChatMessageModel.insertMany(
    Array.from({ length: 5 }, (_, index) => ({
      requestId: request._id,
      donorId: donor._id,
      charityId: charity._id,
      senderId: charity._id,
      senderRole: RoleEnum.Charity,
      body: `message ${index + 1}`,
      createdAt: new Date(base + index * 1000),
      updatedAt: new Date(base + index * 1000),
    })),
  );

  const latest = await list(donor, request._id, { limit: "3" });
  const latestData = latest.body as {
    data: { messages: Array<{ body: string }>; hasMore: boolean };
  };

  assert.deepEqual(
    latestData.data.messages.map((message) => message.body),
    ["message 3", "message 4", "message 5"],
  );
  assert.equal(latestData.data.hasMore, true);

  const older = await list(donor, request._id, {
    limit: "3",
    before: new Date(base + 2000).toISOString(),
  });
  const olderData = older.body as {
    data: { messages: Array<{ body: string }>; hasMore: boolean };
  };

  assert.deepEqual(
    olderData.data.messages.map((message) => message.body),
    ["message 1", "message 2"],
  );
  assert.equal(olderData.data.hasMore, false);
});

test("an unknown request is a 404, not a 500", async () => {
  const donor = await makeDonor();

  await assert.rejects(
    () => list(donor, new Types.ObjectId()),
    (error: unknown) => errorStatus(error) === 404,
  );
});
