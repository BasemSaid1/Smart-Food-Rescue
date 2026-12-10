import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import requestService from "../Modules/Request/request.service";
import impactService from "../Modules/Impact/impact.service";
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
import { hashToken } from "../Utils/security/session";
import { consumeVerificationCode } from "../Utils/security/email-verification";
import {
  fakeReq,
  fakeRes,
  errorMessageOf,
  errorStatus,
  testDbUri,
} from "./helpers";

const TEST_URI = testDbUri("trust");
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
    location: { lat: 30.04, lng: 31.23 },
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
    location: { lat: 30.09, lng: 31.32 },
  });

const makeDonation = async (donorId: Types.ObjectId) =>
  DonationModel.create({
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

// بيرجع طلب مقبول جاهز للاستلام
const acceptedRequest = async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  const created = fakeRes();
  await requestService.createRequest(
    fakeReq({ user: charity, body: { donationId: donation._id.toString() } }),
    created.res,
  );

  const requestId = (created.out.body as { data: { request: { _id: string } } })
    .data.request._id;

  const accepted = fakeRes();
  await requestService.acceptRequest(
    fakeReq({ user: donor, params: { requestId }, body: {} }),
    accepted.res,
  );

  const pickupCode = (
    accepted.out.body as { data: { pickupCode: string } }
  ).data.pickupCode;

  return { donor, charity, donation, requestId, pickupCode };
};

test("accepting a request creates a 4-digit pickup code for the donor", async () => {
  const { requestId, pickupCode } = await acceptedRequest();

  assert.match(pickupCode, /^\d{4}$/);

  const stored = await RequestModel.findById(requestId).select("+pickupCode");
  assert.equal(stored?.pickupCode, pickupCode);
});

test("pickup is refused with a wrong code and accepted with the right one", async () => {
  const { charity, requestId, pickupCode } = await acceptedRequest();

  const wrong = fakeRes();
  await assert.rejects(
    requestService.pickupRequest(
      fakeReq({
        user: charity,
        params: { requestId },
        body: { code: "0000" === pickupCode ? "1111" : "0000" },
      }),
      wrong.res,
    ),
    (error: unknown) => {
      assert.equal(errorStatus(error), 400);
      assert.match(errorMessageOf(error), /Wrong pickup code/);
      return true;
    },
  );

  const right = fakeRes();
  await requestService.pickupRequest(
    fakeReq({ user: charity, params: { requestId }, body: { code: pickupCode } }),
    right.res,
  );

  const stored = await RequestModel.findById(requestId);
  assert.equal(stored?.status, RequestStatusEnum.PickedUp);
  assert.ok(stored?.pickupConfirmedAt instanceof Date);
});

test("a rating needs a delivered request and is stored once", async () => {
  const { donor, charity, requestId, pickupCode } = await acceptedRequest();

  const tooEarly = fakeRes();
  await assert.rejects(
    requestService.rateRequest(
      fakeReq({
        user: donor,
        params: { requestId },
        body: { stars: 5 },
      }),
      tooEarly.res,
    ),
    (error: unknown) => {
      assert.equal(errorStatus(error), 400);
      return true;
    },
  );

  await requestService.pickupRequest(
    fakeReq({ user: charity, params: { requestId }, body: { code: pickupCode } }),
    fakeRes().res,
  );
  await requestService.deliverRequest(
    fakeReq({ user: charity, params: { requestId }, body: {} }),
    fakeRes().res,
  );

  const rated = fakeRes();
  await requestService.rateRequest(
    fakeReq({
      user: donor,
      params: { requestId },
      body: { stars: 4, comment: "Smooth pickup" },
    }),
    rated.res,
  );

  const stored = await RequestModel.findById(requestId);
  assert.equal(stored?.rating?.stars, 4);
  assert.equal(stored?.rating?.comment, "Smooth pickup");

  await assert.rejects(
    requestService.rateRequest(
      fakeReq({
        user: donor,
        params: { requestId },
        body: { stars: 5 },
      }),
      fakeRes().res,
    ),
    (error: unknown) => {
      assert.equal(errorStatus(error), 400);
      return true;
    },
  );
});

test("impact summary is built from delivered donations, not hardcoded numbers", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();

  const completedAt = new Date(Date.now() - HOUR);

  await DonationModel.create([
    {
      title: "Rice",
      category: FoodCategoryEnum.Cooked,
      quantityKg: 10,
      pickupAddress: "Cairo",
      location: { lat: 30.04, lng: 31.23 },
      preparedAt: new Date(Date.now() - 4 * HOUR),
      storageType: StorageTypeEnum.Chilled,
      availableFrom: new Date(Date.now() - 3 * HOUR),
      expiresAt: new Date(Date.now() + 2 * HOUR),
      createdBy: donor._id,
      acceptedBy: charity._id,
      status: DonationStatusEnum.Completed,
      completedAt,
    },
    {
      title: "Bread",
      category: FoodCategoryEnum.Bakery,
      quantityKg: 6,
      pickupAddress: "Cairo",
      location: { lat: 30.04, lng: 31.23 },
      preparedAt: new Date(Date.now() - 4 * HOUR),
      storageType: StorageTypeEnum.Ambient,
      availableFrom: new Date(Date.now() - 3 * HOUR),
      expiresAt: new Date(Date.now() + HOUR),
      createdBy: donor._id,
      acceptedBy: charity._id,
      status: DonationStatusEnum.Completed,
      completedAt,
    },
  ]);

  const res = fakeRes();
  await impactService.summary(fakeReq({ user: donor }), res.res);

  const data = (
    res.out.body as {
      data: {
        totals: {
          kgRescued: number;
          mealsRescued: number;
          donationsCompleted: number;
          charitiesServed: number;
        };
        monthly: Array<{ kg: number }>;
        categories: Array<{ category: string; kg: number }>;
        topCharities: Array<{ kg: number }>;
      };
    }
  ).data;

  assert.equal(data.totals.kgRescued, 16);
  assert.equal(data.totals.mealsRescued, 40);
  assert.equal(data.totals.donationsCompleted, 2);
  assert.equal(data.totals.charitiesServed, 1);
  assert.equal(data.monthly.length, 6);
  assert.equal(
    data.monthly.reduce((sum, month) => sum + month.kg, 0),
    16,
  );
  assert.equal(data.categories.length, 2);
  assert.equal(data.topCharities[0]?.kg, 16);
});

test("an email verification code works once and only when it is right", async () => {
  const email = `verify-${new Types.ObjectId().toString()}@test.local`;

  const user = await UserModel.create({
    firstName: "Verify",
    lastName: "Verifier",
    email,
    password: "Passw0rd!23",
    role: RoleEnum.Donor,
    emailVerificationCodeHash: hashToken("123456"),
    emailVerificationExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  await assert.rejects(
    consumeVerificationCode({ email, code: "654321" }),
    (error: unknown) => {
      assert.equal(errorStatus(error), 400);
      return true;
    },
  );

  await consumeVerificationCode({ email, code: "123456" });

  const confirmed = await UserModel.findById(user._id).select(
    "confirmedAt emailVerificationCodeHash",
  );
  assert.ok(confirmed?.confirmedAt instanceof Date);
  assert.equal(confirmed?.emailVerificationCodeHash, undefined);
});
