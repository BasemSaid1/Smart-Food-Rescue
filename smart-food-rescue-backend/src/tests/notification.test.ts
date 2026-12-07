import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import notificationService from "../Modules/Notifications/notification.service";
import {
  notificationModel,
  NotificationTypeEnum,
} from "../DB/Models/notification.model";
import { UserModel } from "../DB/Models/user.model";
import { RoleEnum } from "../Utils/enums/user.enum";
import { uploadLimits } from "../Utils/multer/local.multer";
import { fakeReq, fakeRes, errorStatus } from "./helpers";

const TEST_URI =
  process.env.TEST_MONGO_URI ??
  "mongodb://127.0.0.1:27017/smart_food_rescue_test";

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

const makeUser = async () =>
  UserModel.create({
    firstName: "Test",
    lastName: "User",
    email: `user-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    role: RoleEnum.Donor,
  });

const makeNotification = async (
  userId: Types.ObjectId,
  senderId: Types.ObjectId,
) =>
  notificationModel.create({
    userId,
    senderId,
    type: NotificationTypeEnum.REQUEST_NEW,
    title: "New Food Request",
    body: "someone requested your donation",
  });

test("list returns only the user notifications with the unread count", async () => {
  const user = await makeUser();
  const other = await makeUser();
  const sender = await makeUser();

  await makeNotification(user._id, sender._id);
  await makeNotification(user._id, sender._id);
  await makeNotification(other._id, sender._id);

  const { res, out } = fakeRes();
  await notificationService.listAllNotification(
    fakeReq({ user, query: {} }),
    res,
  );

  const data = (out.body as { data?: { notifications?: unknown[]; total?: number; unread?: number } })
    .data;
  assert.equal(data?.total, 2);
  assert.equal(data?.unread, 2);
  assert.equal(data?.notifications?.length, 2);
});

test("unreadOnly filters read notifications out", async () => {
  const user = await makeUser();
  const sender = await makeUser();
  const first = await makeNotification(user._id, sender._id);
  await makeNotification(user._id, sender._id);

  const { res, out } = fakeRes();
  await notificationService.markAsRead(
    fakeReq({ user, params: { notificationId: first._id.toString() } }),
    res,
  );

  const { res: listRes, out: listOut } = fakeRes();
  await notificationService.listAllNotification(
    fakeReq({ user, query: { unreadOnly: "true" } }),
    listRes,
  );

  const data = (listOut.body as { data?: { notifications?: unknown[] } }).data;
  assert.equal(data?.notifications?.length, 1);
});

test("a user cannot mark someone else notification as read", async () => {
  const user = await makeUser();
  const other = await makeUser();
  const sender = await makeUser();
  const notification = await makeNotification(other._id, sender._id);

  await assert.rejects(
    () =>
      notificationService.markAsRead(
        fakeReq({ user, params: { notificationId: notification._id.toString() } }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 404,
  );
});

test("mark all as read clears the unread count", async () => {
  const user = await makeUser();
  const sender = await makeUser();
  await makeNotification(user._id, sender._id);
  await makeNotification(user._id, sender._id);

  const { res, out } = fakeRes();
  await notificationService.markAllAsRead(fakeReq({ user }), res);

  const modified = (out.body as { data?: { modified?: number } }).data
    ?.modified;
  assert.equal(modified, 2);
  assert.equal(
    await notificationModel.countDocuments({
      userId: user._id,
      readAt: { $exists: false },
    }),
    0,
  );
});

test("delete removes only the user own notification", async () => {
  const user = await makeUser();
  const sender = await makeUser();
  const notification = await makeNotification(user._id, sender._id);

  const { res, out } = fakeRes();
  await notificationService.deleteNotification(
    fakeReq({ user, params: { notificationId: notification._id.toString() } }),
    res,
  );

  assert.equal(out.status, 200);
  assert.equal(await notificationModel.findById(notification._id), null);
});

test("donation uploads are image only, 5MB, 3 files", () => {
  assert.equal(uploadLimits.donationImages.maxFiles, 3);
  assert.equal(uploadLimits.donationImages.maxSizeMB, 5);
  assert.ok(uploadLimits.donationImages.mimetypes.includes("image/jpeg"));
  assert.ok(uploadLimits.donationImages.mimetypes.includes("image/png"));
  assert.equal(
    (uploadLimits.donationImages.mimetypes as readonly string[]).includes(
      "application/pdf",
    ),
    false,
  );
});
