import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import donationService from "../Modules/Donation/donation.service";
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
import { findDonationCandidates } from "../Utils/geo/nearby";
import { fakeReq, fakeRes, errorStatus, testDbUri } from "./helpers";

const TEST_URI = testDbUri("donation");

const HOUR = 60 * 60 * 1000;

before(async () => {
  await mongoose.connect(TEST_URI);
  // لازم الفهرس يتبني قبل $geoNear
  await DonationModel.init();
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
    role: RoleEnum.Donor,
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
    verificationStatus: VerificationStatusEnum.Approved,
  });

const makeDonation = async (
  donorId: Types.ObjectId,
  overrides: Record<string, unknown> = {},
) =>
  DonationModel.create({
    title: "Cooked rice",
    description: "rice",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 31.23 },
    preparedAt: new Date(Date.now() - 2 * HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + 6 * HOUR),
    status: DonationStatusEnum.Available,
    createdBy: donorId,
    ...overrides,
  });

const makeOpenRequest = async (
  donation: { _id: Types.ObjectId; createdBy: Types.ObjectId },
) => {
  const charity = await makeCharity();
  return RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donation.createdBy,
    status: RequestStatusEnum.Pending,
    openKey: `${donation._id.toString()}:${charity._id.toString()}`,
  });
};

test("a material edit is refused while a request is open", async () => {
  const donor = await makeDonor();
  const donation = await makeDonation(donor._id);
  await makeOpenRequest(donation);

  await assert.rejects(
    () =>
      donationService.updateDonation(
        fakeReq({
          user: donor,
          params: { donationId: donation._id.toString() },
          body: { quantityKg: 5 },
        }),
        fakeRes().res,
      ),
    (error: unknown) =>
      errorStatus(error) === 400 &&
      /open requests/.test(error instanceof Error ? error.message : ""),
  );
});

test("a title edit is still allowed while a request is open", async () => {
  const donor = await makeDonor();
  const donation = await makeDonation(donor._id);
  await makeOpenRequest(donation);

  const { res, out } = fakeRes();
  await donationService.updateDonation(
    fakeReq({
      user: donor,
      params: { donationId: donation._id.toString() },
      body: { title: "Cooked rice tonight" },
    }),
    res,
  );

  assert.equal(out.status, 200);
  const updated = await DonationModel.findById(donation._id);
  assert.equal(updated?.title, "Cooked rice tonight");
});

test("deleting a donation with a pending request is refused", async () => {
  const donor = await makeDonor();
  const donation = await makeDonation(donor._id);
  await makeOpenRequest(donation);

  await assert.rejects(
    () =>
      donationService.deleteDonation(
        fakeReq({
          user: donor,
          params: { donationId: donation._id.toString() },
        }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 400,
  );

  assert.ok(await DonationModel.findById(donation._id));
});

test("deleting is allowed once the request is closed", async () => {
  const donor = await makeDonor();
  const donation = await makeDonation(donor._id);
  const request = await makeOpenRequest(donation);

  await RequestModel.updateOne(
    { _id: request._id },
    { $set: { status: RequestStatusEnum.Cancelled }, $unset: { openKey: 1 } },
  );

  const { res, out } = fakeRes();
  await donationService.deleteDonation(
    fakeReq({
      user: donor,
      params: { donationId: donation._id.toString() },
    }),
    res,
  );

  assert.equal(out.status, 200);
  // الحذف soft delete: بيقفل التبرع مش بيمسحه من الداتابيز
  const deleted = await DonationModel.findById(donation._id);
  assert.ok(deleted?.freezedAt);
  assert.equal(deleted?.status, DonationStatusEnum.Cancelled);
});

test("candidates skip expired and not yet available donations", async () => {
  const donor = await makeDonor();
  await makeDonation(donor._id, { title: "fresh one" });
  await makeDonation(donor._id, {
    title: "expired one",
    expiresAt: new Date(Date.now() - HOUR),
  });
  await makeDonation(donor._id, {
    title: "later one",
    availableFrom: new Date(Date.now() + 3 * HOUR),
  });

  const rows = await findDonationCandidates({
    near: { lat: 30.04, lng: 31.23 },
  });

  assert.deepEqual(
    rows.map((row) => row.title),
    ["fresh one"],
  );
});
