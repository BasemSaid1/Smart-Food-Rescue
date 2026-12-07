import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import requestService from "../Modules/Request/request.service";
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
import { fakeReq, fakeRes, errorMessageOf, errorStatus } from "./helpers";

// قاعدة بيانات منفصلة عشان الاختبارات ما تلمسش بيانات الديمو
const TEST_URI =
  process.env.TEST_MONGO_URI ??
  "mongodb://127.0.0.1:27017/smart_food_rescue_test";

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

const makeCharity = async (
  status: VerificationStatusEnum = VerificationStatusEnum.Approved,
) =>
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
    verificationStatus: status,
  });

const makeDonation = async (donorId: Types.ObjectId, offsetHours = -1) =>
  DonationModel.create({
    title: "Cooked rice",
    description: "rice from tonight",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 31.23 },
    preparedAt: new Date(Date.now() - 2 * HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() + offsetHours * HOUR),
    expiresAt: new Date(Date.now() + 6 * HOUR),
    createdBy: donorId,
  });

test("a pending charity cannot create a request", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity(VerificationStatusEnum.Pending);
  const donation = await makeDonation(donor._id);
  const { res } = fakeRes();

  await assert.rejects(
    () =>
      requestService.createRequest(
        fakeReq({
          user: charity,
          body: { donationId: donation._id.toString() },
        }),
        res,
      ),
    (error: unknown) => errorStatus(error) === 403,
  );
});

test("a request is refused before availableFrom", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id, 3);
  const { res } = fakeRes();

  await assert.rejects(
    () =>
      requestService.createRequest(
        fakeReq({
          user: charity,
          body: { donationId: donation._id.toString() },
        }),
        res,
      ),
    (error: unknown) =>
      errorStatus(error) === 400 &&
      /not available for pickup yet/.test(errorMessageOf(error)),
  );
});

test("an approved charity creates one request and cannot duplicate it", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  const first = fakeRes();
  await requestService.createRequest(
    fakeReq({ user: charity, body: { donationId: donation._id.toString() } }),
    first.res,
  );
  assert.equal(first.out.status, 201);

  await assert.rejects(
    () =>
      requestService.createRequest(
        fakeReq({
          user: charity,
          body: { donationId: donation._id.toString() },
        }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 400,
  );
});

test("only the donor can accept, and accepting reserves the donation", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const other = await makeCharity();
  const donation = await makeDonation(donor._id);

  const mine = await RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status: RequestStatusEnum.Pending,
    timeline: [],
  });

  const theirs = await RequestModel.create({
    donationId: donation._id,
    charityId: other._id,
    donorId: donor._id,
    status: RequestStatusEnum.Pending,
    timeline: [],
  });

  await assert.rejects(
    () =>
      requestService.acceptRequest(
        fakeReq({ user: charity, params: { requestId: mine._id.toString() } }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 403,
  );

  const { res, out } = fakeRes();
  await requestService.acceptRequest(
    fakeReq({ user: donor, params: { requestId: mine._id.toString() } }),
    res,
  );

  assert.equal(out.status, 200);

  const reserved = await DonationModel.findById(donation._id);
  assert.equal(reserved?.status, DonationStatusEnum.Reserved);
  assert.equal(reserved?.acceptedBy?.toString(), charity._id.toString());

  const accepted = await RequestModel.findById(mine._id);
  assert.equal(accepted?.status, RequestStatusEnum.Accepted);

  const rejected = await RequestModel.findById(theirs._id);
  assert.equal(rejected?.status, RequestStatusEnum.Rejected);
});

test("accepting the same request twice fails the second time", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  const request = await RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status: RequestStatusEnum.Pending,
    timeline: [],
  });

  await requestService.acceptRequest(
    fakeReq({ user: donor, params: { requestId: request._id.toString() } }),
    fakeRes().res,
  );

  await assert.rejects(
    () =>
      requestService.acceptRequest(
        fakeReq({ user: donor, params: { requestId: request._id.toString() } }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 400,
  );
});

test("two charities cannot both accept the same donation (parallel accepts)", async () => {
  const donor = await makeDonor();
  const donation = await makeDonation(donor._id);

  const charities = await Promise.all(
    Array.from({ length: 8 }, () => makeCharity()),
  );

  const requests = await Promise.all(
    charities.map((charity) =>
      RequestModel.create({
        donationId: donation._id,
        charityId: charity._id,
        donorId: donor._id,
        status: RequestStatusEnum.Pending,
        timeline: [],
      }),
    ),
  );

  const results = await Promise.allSettled(
    requests.map((request) =>
      requestService.acceptRequest(
        fakeReq({ user: donor, params: { requestId: request._id.toString() } }),
        fakeRes().res,
      ),
    ),
  );

  const won = results.filter((result) => result.status === "fulfilled");
  const lost = results.filter((result) => result.status === "rejected");

  assert.equal(won.length, 1, "exactly one accept must win");
  assert.equal(lost.length, requests.length - 1);

  const finalDonation = await DonationModel.findById(donation._id);
  assert.equal(finalDonation?.status, DonationStatusEnum.Reserved);

  const accepted = await RequestModel.countDocuments({
    donationId: donation._id,
    status: RequestStatusEnum.Accepted,
  });
  assert.equal(accepted, 1);

  const winner = await RequestModel.findOne({
    donationId: donation._id,
    status: RequestStatusEnum.Accepted,
  });
  assert.equal(
    finalDonation?.acceptedBy?.toString(),
    winner?.charityId.toString(),
  );
});

const expectRefused = async (
  donationOverrides: Record<string, unknown>,
  charityOverrides: Record<string, unknown> = {},
  pattern: RegExp,
) => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  if (Object.keys(charityOverrides).length > 0) {
    await UserModel.updateOne({ _id: charity._id }, { $set: charityOverrides });
    Object.assign(charity, charityOverrides);
  }
  const donation = await makeDonation(donor._id);
  await DonationModel.updateOne(
    { _id: donation._id },
    { $set: donationOverrides },
  );
  const { res } = fakeRes();

  await assert.rejects(
    () =>
      requestService.createRequest(
        fakeReq({
          user: charity,
          body: { donationId: donation._id.toString() },
        }),
        res,
      ),
    (error: unknown) =>
      errorStatus(error) === 400 && pattern.test(errorMessageOf(error)),
  );

  assert.equal(await RequestModel.countDocuments({}), 0);
};

test("a request is refused when the pickup window is over the storage limit", async () => {
  await expectRefused(
    {
      storageType: StorageTypeEnum.Ambient,
      preparedAt: new Date(Date.now() - 10 * HOUR),
    },
    {},
    /over the 4h estimate/,
  );
});

test("a request is refused when the charity does not accept the category", async () => {
  await expectRefused(
    { category: FoodCategoryEnum.Dairy },
    { acceptedCategories: [FoodCategoryEnum.Cooked] },
    /does not accept Dairy/,
  );
});

test("a request is refused when the donation has expired", async () => {
  await expectRefused(
    {
      // لازم الترتيب يفضل سليم: preparedAt <= availableFrom <= expiresAt
      preparedAt: new Date(Date.now() - 7 * HOUR),
      availableFrom: new Date(Date.now() - 6 * HOUR),
      expiresAt: new Date(Date.now() - HOUR),
    },
    {},
    /has expired/,
  );
});

test("a request is refused when the pickup window dates are out of order", async () => {
  await expectRefused(
    {
      preparedAt: new Date(Date.now() - 7 * HOUR),
      availableFrom: new Date(Date.now() - HOUR),
      expiresAt: new Date(Date.now() - 6 * HOUR),
    },
    {},
    /missing or invalid/,
  );
});

test("a request is refused when preparedAt is missing", async () => {
  await expectRefused({ preparedAt: null }, {}, /missing or invalid/);
});

test("a request larger than the charity capacity is still allowed", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  await UserModel.updateOne({ _id: charity._id }, { $set: { capacityKg: 1 } });
  charity.capacityKg = 1;
  const donation = await makeDonation(donor._id);
  const { res, out } = fakeRes();

  await requestService.createRequest(
    fakeReq({
      user: charity,
      body: { donationId: donation._id.toString() },
    }),
    res,
  );

  assert.equal(out.status, 201);
});
