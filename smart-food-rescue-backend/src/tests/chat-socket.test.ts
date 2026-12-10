import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import type { Server as SocketServer, Socket } from "socket.io";
import { registerChatSocket } from "../socket/chat.socket";
import { ChatMessageModel } from "../DB/Models/message.model";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import { RoleEnum, VerificationStatusEnum } from "../Utils/enums/user.enum";
import {
  FoodCategoryEnum,
  RequestStatusEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import { testDbUri } from "./helpers";

const TEST_URI = testDbUri("chat-socket");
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

interface IEmission {
  room: string;
  event: string;
  payload: unknown;
}

// io وهمي بيسجل كل emit مع الغرفة
const fakeIo = (): { io: SocketServer; emissions: IEmission[] } => {
  const emissions: IEmission[] = [];

  const io = {
    to: (room: string) => ({
      emit: (event: string, payload: unknown) => {
        emissions.push({ room, event, payload });
        return true;
      },
    }),
  } as unknown as SocketServer;

  return { io, emissions };
};

interface IFakeSocket {
  socket: Socket;
  handlers: Map<string, (...args: unknown[]) => unknown>;
  joined: string[];
  emitted: Array<{ event: string; payload: unknown }>;
  relayed: IEmission[];
}

const fakeSocket = (userId: string, role: RoleEnum): IFakeSocket => {
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const joined: string[] = [];
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const relayed: IEmission[] = [];

  const socket = {
    data: { userId, role },
    join: async (room: string) => {
      joined.push(room);
    },
    on: (event: string, handler: (...args: unknown[]) => unknown) => {
      handlers.set(event, handler);
    },
    emit: (event: string, payload: unknown) => {
      emitted.push({ event, payload });
      return true;
    },
    to: (room: string) => ({
      emit: (event: string, payload: unknown) => {
        relayed.push({ room, event, payload });
        return true;
      },
    }),
  } as unknown as Socket;

  return { socket, handlers, joined, emitted, relayed };
};

const call = async (
  handlers: Map<string, (...args: unknown[]) => unknown>,
  event: string,
  payload: unknown,
): Promise<Record<string, unknown>> => {
  const handler = handlers.get(event);
  assert.ok(handler, `missing handler ${event}`);

  const answers: Array<Record<string, unknown>> = [];
  await handler(payload, (value: Record<string, unknown>) => answers.push(value));

  return answers[0] ?? {};
};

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
  });

  return RequestModel.create({
    donationId: donation._id,
    charityId,
    donorId,
    status: RequestStatusEnum.Pending,
    timeline: [{ status: RequestStatusEnum.Pending, at: new Date() }],
  });
};

test("a socket joins its own room and the room of the request it opens", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const { io } = fakeIo();
  const fake = fakeSocket(charity._id.toString(), RoleEnum.Charity);
  registerChatSocket(io, fake.socket);

  const answer = await call(fake.handlers, "chat:join", {
    requestId: request._id.toString(),
  });

  assert.equal(answer.ok, true);
  assert.ok(fake.joined.includes(`user:${charity._id.toString()}`));
  assert.ok(fake.joined.includes(`request:${request._id.toString()}`));
});

test("a message from the socket is saved and pushed to the request room", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const { io, emissions } = fakeIo();
  const fake = fakeSocket(charity._id.toString(), RoleEnum.Charity);
  registerChatSocket(io, fake.socket);

  const answer = await call(fake.handlers, "chat:message", {
    requestId: request._id.toString(),
    body: "I can be there in 20 minutes",
  });

  assert.equal(answer.ok, true);

  const stored = await ChatMessageModel.find({ requestId: request._id }).lean();
  assert.equal(stored.length, 1);

  const toRoom = emissions.find(
    (item) =>
      item.room === `request:${request._id.toString()}` &&
      item.event === "chat:message",
  );
  assert.ok(toRoom);

  const toDonor = emissions.find(
    (item) =>
      item.room === `user:${donor._id.toString()}` &&
      item.event === "chat:unread",
  );
  assert.ok(toDonor);
  assert.deepEqual(toDonor.payload, {
    requestId: request._id.toString(),
    unread: 1,
  });
});

test("a stranger socket gets an error and writes nothing", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const outsider = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const { io, emissions } = fakeIo();
  const fake = fakeSocket(outsider._id.toString(), RoleEnum.Charity);
  registerChatSocket(io, fake.socket);

  const answer = await call(fake.handlers, "chat:message", {
    requestId: request._id.toString(),
    body: "let me in",
  });

  assert.equal(answer.ok, false);
  assert.equal(await ChatMessageModel.countDocuments({}), 0);
  assert.equal(emissions.length, 0);
  assert.ok(fake.emitted.some((item) => item.event === "chat:error"));
});

test("reading from the socket clears the counter and tells the room", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  await ChatMessageModel.create({
    requestId: request._id,
    donorId: donor._id,
    charityId: charity._id,
    senderId: charity._id,
    senderRole: RoleEnum.Charity,
    body: "hello",
  });

  const { io, emissions } = fakeIo();
  const fake = fakeSocket(donor._id.toString(), RoleEnum.Donor);
  registerChatSocket(io, fake.socket);

  const answer = await call(fake.handlers, "chat:read", {
    requestId: request._id.toString(),
  });

  assert.equal(answer.ok, true);
  assert.equal(answer.marked, 1);
  assert.ok(
    emissions.some(
      (item) => item.room === `request:${request._id.toString()}` && item.event === "chat:read",
    ),
  );
});

test("typing is relayed to the other side of the request only", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const { io } = fakeIo();
  const fake = fakeSocket(charity._id.toString(), RoleEnum.Charity);
  registerChatSocket(io, fake.socket);

  const handler = fake.handlers.get("chat:typing");
  assert.ok(handler);
  await handler({ requestId: request._id.toString() });

  assert.equal(fake.relayed.length, 1);
  assert.equal(fake.relayed[0]?.room, `request:${request._id.toString()}`);
  assert.equal(fake.relayed[0]?.event, "chat:typing");
});

test("typing is not relayed for a request the user is not part of", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const outsider = await makeCharity();
  const request = await makeRequest(donor._id, charity._id);

  const { io } = fakeIo();
  const fake = fakeSocket(outsider._id.toString(), RoleEnum.Charity);
  registerChatSocket(io, fake.socket);

  const handler = fake.handlers.get("chat:typing");
  assert.ok(handler);
  await handler({ requestId: request._id.toString() });

  assert.equal(fake.relayed.length, 0);
});

test("a bad request id is refused before touching the database", async () => {
  const { io } = fakeIo();
  const fake = fakeSocket(new Types.ObjectId().toString(), RoleEnum.Charity);
  registerChatSocket(io, fake.socket);

  const answer = await call(fake.handlers, "chat:join", { requestId: "nope" });

  assert.equal(answer.ok, false);
});
