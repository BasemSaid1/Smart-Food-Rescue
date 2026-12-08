import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { UserModel } from "../DB/Models/user.model";
import { SessionModel } from "../DB/Models/session.model";
import { RoleEnum } from "../Utils/enums/user.enum";
import { env } from "../Config/config.service";
import {
  createSession,
  revokeSession,
  rotateSession,
} from "../Utils/security/session";
import { decodeTokenValue, generateToken } from "../Utils/security/token";
import { errorStatus } from "./helpers";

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
  await Promise.all([UserModel.deleteMany({}), SessionModel.deleteMany({})]);
});

const makeUser = async () =>
  UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `donor-${new mongoose.Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Donor,
  });

test("an access token works while its session is active and stops after logout", async () => {
  const user = await makeUser();
  const { accessToken, session } = await createSession({ user });

  const decoded = await decodeTokenValue({ token: accessToken });
  assert.equal(decoded.user._id.equals(user._id), true);

  await revokeSession(session._id.toString());

  await assert.rejects(
    () => decodeTokenValue({ token: accessToken }),
    (error: unknown) => errorStatus(error) === 401,
  );
});

test("an access token without a session id is refused", async () => {
  const user = await makeUser();
  const token = generateToken({
    payload: { _id: user._id.toString(), role: user.role },
    secret: env.ACCESS_DONOR_SIGNATURE,
    options: { expiresIn: 60 },
  });

  await assert.rejects(
    () => decodeTokenValue({ token }),
    (error: unknown) => errorStatus(error) === 401,
  );
});

test("reusing an old refresh token closes the session and its access tokens", async () => {
  const user = await makeUser();
  const first = await createSession({ user });

  const rotated = await rotateSession({
    user,
    sessionId: first.session._id.toString(),
    presentedToken: first.refreshToken,
  });

  assert.equal(
    (await decodeTokenValue({ token: rotated.accessToken })).user._id.equals(
      user._id,
    ),
    true,
  );

  await assert.rejects(
    () =>
      rotateSession({
        user,
        sessionId: first.session._id.toString(),
        presentedToken: first.refreshToken,
      }),
    (error: unknown) => errorStatus(error) === 401,
  );

  await assert.rejects(
    () => decodeTokenValue({ token: rotated.accessToken }),
    (error: unknown) => errorStatus(error) === 401,
  );
});
