import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import type { Server as SocketServer, Socket } from "socket.io";
import { handleConnection } from "../socket";
import { userRoom } from "../socket/chat.events";
import { sendNotification } from "../Utils/notifications/send.notification";
import { NotificationTypeEnum, notificationModel } from "../DB/Models/notification.model";
import { UserModel } from "../DB/Models/user.model";
import { RoleEnum } from "../Utils/enums/user.enum";
import { testDbUri } from "./helpers";

const TEST_URI = testDbUri("round8-socket");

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
    notificationModel.deleteMany({}),
  ]);
});

interface IFakeSocket {
  socket: Socket;
  handlers: string[];
  joined: string[];
  disconnects: Array<boolean | undefined>;
}

const fakeSocket = (data: Record<string, unknown>): IFakeSocket => {
  const handlers: string[] = [];
  const joined: string[] = [];
  const disconnects: Array<boolean | undefined> = [];

  const socket = {
    data,
    on: (event: string) => handlers.push(event),
    join: async (room: string) => {
      joined.push(room);
    },
    emit: () => true,
    to: () => ({ emit: () => true }),
    disconnect: (close?: boolean) => {
      disconnects.push(close);
      return socket;
    },
  } as unknown as Socket;

  return { socket, handlers, joined, disconnects };
};

const fakeIo = (): SocketServer => ({}) as SocketServer;

test("a recovered socket without auth data is closed, not left half-signed-in", () => {
  // مع connectionStateRecovery الغرف بترجع لكن socket.data بيفضل فاضي،
  // وأي chat:message بعد كده بيرمي خطأ. لازم handshake جديد بالتوكن
  const fake = fakeSocket({});
  handleConnection(fakeIo(), fake.socket);

  assert.deepEqual(fake.disconnects, [true]);
  assert.deepEqual(fake.handlers, []);
});

test("a socket with auth data joins its own room and registers the chat events", () => {
  const userId = new Types.ObjectId().toString();
  const fake = fakeSocket({ userId, role: RoleEnum.Donor });

  handleConnection(fakeIo(), fake.socket);

  assert.deepEqual(fake.disconnects, []);
  assert.deepEqual(fake.joined, [userRoom(userId)]);
  assert.ok(fake.handlers.includes("chat:message"));
});

const makeUser = () =>
  UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `user-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Donor,
  });

test("the same notification is not sent twice in a row", async () => {
  const receiver = await makeUser();
  const sender = await makeUser();
  const requestId = new Types.ObjectId();

  const payload = {
    userId: receiver._id,
    senderId: sender._id,
    type: NotificationTypeEnum.REQUEST_ACCEPTED,
    title: "Request Accepted",
    body: "Donor One accepted your request for \"Rice\"",
    requestId,
  };

  await sendNotification(payload);
  await sendNotification(payload);

  assert.equal(
    await notificationModel.countDocuments({ userId: receiver._id }),
    1,
  );
});

test("a real second event with a different text still gets through", async () => {
  const receiver = await makeUser();
  const sender = await makeUser();
  const requestId = new Types.ObjectId();

  await sendNotification({
    userId: receiver._id,
    senderId: sender._id,
    type: NotificationTypeEnum.PICKUP_SCHEDULED,
    title: "Pickup scheduled",
    body: "Pickup at 4:00 PM",
    requestId,
  });

  await sendNotification({
    userId: receiver._id,
    senderId: sender._id,
    type: NotificationTypeEnum.PICKUP_SCHEDULED,
    title: "Pickup scheduled",
    body: "Pickup at 6:00 PM",
    requestId,
  });

  assert.equal(
    await notificationModel.countDocuments({ userId: receiver._id }),
    2,
  );
});

test("an old identical notification does not block a new one", async () => {
  const receiver = await makeUser();
  const sender = await makeUser();
  const requestId = new Types.ObjectId();

  const payload = {
    userId: receiver._id,
    senderId: sender._id,
    type: NotificationTypeEnum.REQUEST_DELIVERED,
    title: "Food Delivered",
    body: "Delivered",
    requestId,
  };

  await notificationModel.create({
    ...payload,
    createdAt: new Date(Date.now() - 10 * 60 * 1000),
  });

  await sendNotification(payload);

  assert.equal(
    await notificationModel.countDocuments({ userId: receiver._id }),
    2,
  );
});
