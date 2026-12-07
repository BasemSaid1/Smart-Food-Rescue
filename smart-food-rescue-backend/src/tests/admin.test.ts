import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import adminService from "../Modules/Admin/admin.service";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import { SessionModel } from "../DB/Models/session.model";
import { RoleEnum, VerificationStatusEnum } from "../Utils/enums/user.enum";
import { FoodCategoryEnum } from "../Utils/enums/donation.enum";
import { createSession, hashToken } from "../Utils/security/session";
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
    DonationModel.deleteMany({}),
    RequestModel.deleteMany({}),
    SessionModel.deleteMany({}),
  ]);
});

const makeAdmin = async () =>
  UserModel.create({
    firstName: "Admin",
    lastName: "One",
    email: `admin-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    role: RoleEnum.Admin,
  });

const makeCharity = async () =>
  UserModel.create({
    firstName: "Charity",
    lastName: "One",
    email: `charity-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    role: RoleEnum.Charity,
    organizationName: "Test Bank",
    acceptedCategories: [FoodCategoryEnum.Cooked],
    verificationStatus: VerificationStatusEnum.Pending,
  });

test("an admin approves a pending charity", async () => {
  const admin = await makeAdmin();
  const charity = await makeCharity();
  const { res, out } = fakeRes();

  await adminService.verifyCharity(
    fakeReq({
      user: admin,
      params: { userId: charity._id.toString() },
      body: { status: "Approved" },
    }),
    res,
  );

  assert.equal(out.status, 200);
  const updated = await UserModel.findById(charity._id);
  assert.equal(updated?.verificationStatus, VerificationStatusEnum.Approved);
  assert.equal(updated?.verifiedBy?.toString(), admin._id.toString());
});

test("an admin rejects a charity with a note", async () => {
  const admin = await makeAdmin();
  const charity = await makeCharity();
  const { res } = fakeRes();

  await adminService.verifyCharity(
    fakeReq({
      user: admin,
      params: { userId: charity._id.toString() },
      body: { status: "Rejected", note: "papers missing" },
    }),
    res,
  );

  const updated = await UserModel.findById(charity._id);
  assert.equal(updated?.verificationStatus, VerificationStatusEnum.Rejected);
  assert.equal(updated?.verificationNote, "papers missing");
});

test("verifying a donor is refused", async () => {
  const admin = await makeAdmin();
  const donor = await UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `donor-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    role: RoleEnum.Donor,
  });

  await assert.rejects(
    () =>
      adminService.verifyCharity(
        fakeReq({
          user: admin,
          params: { userId: donor._id.toString() },
          body: { status: "Approved" },
        }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 404,
  );
});

test("block and unblock set and clear blockedAt", async () => {
  const admin = await makeAdmin();
  const charity = await makeCharity();

  await adminService.blockUser(
    fakeReq({ user: admin, params: { userId: charity._id.toString() } }),
    fakeRes().res,
  );
  assert.ok((await UserModel.findById(charity._id))?.blockedAt);

  await adminService.unblockUser(
    fakeReq({ user: admin, params: { userId: charity._id.toString() } }),
    fakeRes().res,
  );
  assert.equal((await UserModel.findById(charity._id))?.blockedAt, undefined);
});

test("an admin account cannot be blocked", async () => {
  const admin = await makeAdmin();
  const other = await makeAdmin();

  await assert.rejects(
    () =>
      adminService.blockUser(
        fakeReq({ user: admin, params: { userId: other._id.toString() } }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 404,
  );
});

test("stats count pending charities", async () => {
  await makeAdmin();
  await makeCharity();
  await makeCharity();

  const { res, out } = fakeRes();
  await adminService.getStats(fakeReq({ user: await makeAdmin() }), res);

  const stats = (
    out.body as { data?: { overview?: { pendingCharities?: number } } }
  ).data?.overview;
  assert.equal(stats?.pendingCharities, 2);
});

test("an admin issued reset token works once and revokes sessions", async () => {
  const admin = await makeAdmin();
  const charity = await makeCharity();
  const session = await createSession({ user: charity });

  const { res, out } = fakeRes();
  await adminService.issuePasswordReset(
    fakeReq({ user: admin, params: { userId: charity._id.toString() } }),
    res,
  );

  const token = (out.body as { data?: { resetToken?: string } }).data
    ?.resetToken;
  assert.ok(token);

  const stored = await UserModel.findById(charity._id).select(
    "+resetPasswordTokenHash",
  );
  assert.equal(stored?.resetPasswordTokenHash, hashToken(token!));

  const revoked = await SessionModel.findById(session.session._id);
  assert.ok(revoked?.revokedAt);
});
