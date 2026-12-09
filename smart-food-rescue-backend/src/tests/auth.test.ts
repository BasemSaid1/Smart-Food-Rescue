import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import authService from "../Modules/Auth/auth.service";
import { UserModel } from "../DB/Models/user.model";
import { SessionModel } from "../DB/Models/session.model";
import { RoleEnum, VerificationStatusEnum } from "../Utils/enums/user.enum";
import { FoodCategoryEnum } from "../Utils/enums/donation.enum";
import { createSession, hashToken } from "../Utils/security/session";
import { createRefreshToken } from "../Utils/security/token";
import {
  fakeReq,
  fakeRes,
  errorMessageOf,
  errorStatus,
  testDbUri,
} from "./helpers";

const TEST_URI = testDbUri("auth");

const PW = "Passw0rd!23";

before(async () => {
  await mongoose.connect(TEST_URI);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([UserModel.deleteMany({}), SessionModel.deleteMany({})]);
});

const email = () => `user-${new Types.ObjectId().toString()}@test.local`;

const makeUser = async (overrides: Record<string, unknown> = {}) =>
  UserModel.create({
    firstName: "Test",
    lastName: "User",
    email: email(),
    password: PW,
    role: RoleEnum.Donor,
    ...overrides,
  });

test("signup creates a donor account and sets no confirmation flag", async () => {
  const address = email();
  const { res, out } = fakeRes();

  await authService.signup(
    fakeReq({
      body: {
        firstName: "Test",
        lastName: "User",
        email: address,
        password: PW,
        confirmPassword: PW,
        role: "Donor",
      },
    }),
    res,
  );

  assert.equal(out.status, 201);

  const user = await UserModel.findOne({ email: address });

  assert.ok(user);
  assert.equal(user?.confirmedAt, undefined);
});

test("signup refuses a duplicate email", async () => {
  const user = await makeUser();
  const { res } = fakeRes();

  await assert.rejects(
    () =>
      authService.signup(
        fakeReq({
          body: {
            firstName: "Test",
            lastName: "User",
            email: user.email,
            password: PW,
            confirmPassword: PW,
            role: "Donor",
          },
        }),
        res,
      ),
    (error: unknown) => errorStatus(error) === 409,
  );
});

test("a charity signs up as Pending with its accepted categories", async () => {
  const address = email();
  const { res } = fakeRes();

  await authService.signup(
    fakeReq({
      body: {
        firstName: "Sara",
        lastName: "Khaled",
        email: address,
        password: PW,
        confirmPassword: PW,
        role: "Charity",
        organizationName: "Food Bank",
        acceptedCategories: ["Bakery"],
      },
    }),
    res,
  );

  const user = await UserModel.findOne({ email: address });

  assert.equal(user?.verificationStatus, VerificationStatusEnum.Pending);
  assert.deepEqual(user?.acceptedCategories, [FoodCategoryEnum.Bakery]);
});

test("login returns tokens, sets the session cookies and creates one session", async () => {
  const user = await makeUser();
  const { res, out } = fakeRes();

  await authService.login(
    fakeReq({
      body: {
        email: user.email,
        password: PW,
      },
    }),
    res,
  );

  assert.equal(out.status, 200);

  const names = (out.cookies ?? []).map((cookie) => cookie.name);

  assert.deepEqual(names.sort(), ["sfr_access", "sfr_csrf", "sfr_refresh"]);

  assert.equal(await SessionModel.countDocuments({ userId: user._id }), 1);
});

test("login refuses a wrong password and a blocked account", async () => {
  const user = await makeUser();
  const { res } = fakeRes();

  // Wrong password must return 401 with the generic authentication message.
  await assert.rejects(
    () =>
      authService.login(
        fakeReq({
          body: {
            email: user.email,
            password: "wrong-password",
          },
        }),
        res,
      ),
    (error: unknown) => {
      assert.equal(
        errorStatus(error),
        401,
        "Wrong password should return status 401",
      );

      assert.match(
        errorMessageOf(error),
        /Invalid email or password/,
        "Wrong password should return the generic authentication message",
      );

      return true;
    },
  );

  // Block the account after verifying the wrong-password behavior.
  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        blockedAt: new Date(),
      },
    },
  );

  // Correct password on a blocked account must return 400.
  await assert.rejects(
    () =>
      authService.login(
        fakeReq({
          body: {
            email: user.email,
            password: PW,
          },
        }),
        res,
      ),
    (error: unknown) => {
      assert.equal(
        errorStatus(error),
        400,
        "Blocked account should return status 400",
      );

      assert.match(
        errorMessageOf(error),
        /blocked/i,
        "Blocked account should return a blocked message",
      );

      return true;
    },
  );
});

test("refresh rotates the stored hash and issues a different token", async () => {
  const user = await makeUser();
  const first = await createSession({ user });

  const { res } = fakeRes();

  await authService.refreshToken(
    fakeReq({
      body: {
        refreshToken: first.refreshToken,
      },
      headers: {},
    }),
    res,
  );

  const session = await SessionModel.findById(first.session._id);

  assert.notEqual(session?.refreshTokenHash, hashToken(first.refreshToken));
});

test("replaying an old refresh token revokes the session", async () => {
  const user = await makeUser();
  const first = await createSession({ user });
  const { res } = fakeRes();

  await authService.refreshToken(
    fakeReq({
      body: {
        refreshToken: first.refreshToken,
      },
      headers: {},
    }),
    res,
  );

  await assert.rejects(
    () =>
      authService.refreshToken(
        fakeReq({
          body: {
            refreshToken: first.refreshToken,
          },
          headers: {},
        }),
        res,
      ),
    (error: unknown) => errorStatus(error) === 401,
  );

  const session = await SessionModel.findById(first.session._id);

  assert.ok(session?.revokedAt);
});

test("a revoked session cannot refresh", async () => {
  const user = await makeUser();
  const created = await createSession({ user });

  await SessionModel.updateOne(
    { _id: created.session._id },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
  );

  const { res } = fakeRes();

  await assert.rejects(
    () =>
      authService.refreshToken(
        fakeReq({
          body: {
            refreshToken: created.refreshToken,
          },
          headers: {},
        }),
        res,
      ),
    (error: unknown) => errorStatus(error) === 401,
  );
});

test("logout revokes the session and clears the cookies", async () => {
  const user = await makeUser();
  const created = await createSession({ user });
  const { res, out } = fakeRes();

  await authService.logout(
    fakeReq({
      body: {
        refreshToken: created.refreshToken,
      },
      headers: {},
    }),
    res,
  );

  assert.equal(out.status, 200);
  assert.ok((out.cleared ?? []).includes("sfr_refresh"));

  const session = await SessionModel.findById(created.session._id);

  assert.ok(session?.revokedAt);
});

test("forgot password stores only a hash and reset consumes the token once", async () => {
  const user = await makeUser();
  const { res, out } = fakeRes();

  await authService.forgotPassword(
    fakeReq({
      body: {
        email: user.email,
      },
    }),
    res,
  );

  const token = (out.body as { data?: { resetToken?: string } }).data
    ?.resetToken;

  assert.ok(token);

  const stored = await UserModel.findById(user._id).select(
    "+resetPasswordTokenHash",
  );

  assert.equal(stored?.resetPasswordTokenHash, hashToken(token!));
  assert.equal(stored?.password.includes(token!), false);

  const { res: resetRes, out: resetOut } = fakeRes();

  await authService.resetPassword(
    fakeReq({
      body: {
        token,
        password: "NewPassw0rd!23",
        confirmPassword: "NewPassw0rd!23",
      },
    }),
    resetRes,
  );

  assert.equal(resetOut.status, 200);

  await assert.rejects(
    () =>
      authService.resetPassword(
        fakeReq({
          body: {
            token,
            password: "NewPassw0rd!23",
            confirmPassword: "NewPassw0rd!23",
          },
        }),
        resetRes,
      ),
    (error: unknown) => errorStatus(error) === 400,
  );
});

test("reset password revokes every session of that user", async () => {
  const user = await makeUser();
  const created = await createSession({ user });

  const { res, out } = fakeRes();

  await authService.forgotPassword(
    fakeReq({
      body: {
        email: user.email,
      },
    }),
    res,
  );

  const token = (out.body as { data?: { resetToken?: string } }).data
    ?.resetToken;

  await authService.resetPassword(
    fakeReq({
      body: {
        token,
        password: "NewPassw0rd!23",
        confirmPassword: "NewPassw0rd!23",
      },
    }),
    fakeRes().res,
  );

  const session = await SessionModel.findById(created.session._id);

  assert.ok(session?.revokedAt);
});

test("a refresh token signed for another session id is refused", async () => {
  const user = await makeUser();

  await createSession({ user });

  const forged = createRefreshToken(user, new Types.ObjectId().toString());

  const { res } = fakeRes();

  await assert.rejects(
    () =>
      authService.refreshToken(
        fakeReq({
          body: {
            refreshToken: forged,
          },
          headers: {},
        }),
        res,
      ),
    (error: unknown) => errorStatus(error) === 401,
  );
});
