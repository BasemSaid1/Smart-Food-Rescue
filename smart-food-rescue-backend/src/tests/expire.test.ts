import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import donationService, {
  expireOldDonations,
} from "../Modules/Donation/donation.service";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RoleEnum } from "../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import { fakeReq, fakeRes, testDbUri } from "./helpers";

const TEST_URI = testDbUri("expire");
const HOUR = 60 * 60 * 1000;

before(async () => {
  await mongoose.connect(TEST_URI);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([UserModel.deleteMany({}), DonationModel.deleteMany({})]);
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

// تبرع وقته خلص لكن حالته لسه Available: مهمة الصيانة بس هي اللي بتقفله
const makeExpiredDonation = async (donorId: Types.ObjectId) =>
  DonationModel.create({
    title: "Old bread",
    description: "bakery leftovers",
    category: FoodCategoryEnum.Bakery,
    quantityKg: 5,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 23 + 8.23 },
    preparedAt: new Date(Date.now() - 10 * HOUR),
    storageType: StorageTypeEnum.Ambient,
    availableFrom: new Date(Date.now() - 9 * HOUR),
    expiresAt: new Date(Date.now() - HOUR),
    createdBy: donorId,
    status: DonationStatusEnum.Available,
  });

test("listing donations no longer writes the expiry on every read", async () => {
  const donor = await makeDonor();
  const donation = await makeExpiredDonation(donor._id);

  const { res } = fakeRes();
  await donationService.listDonations(fakeReq({ query: {}, user: donor }), res);

  const row = await DonationModel.findById(donation._id).lean();
  assert.equal(row?.status, DonationStatusEnum.Available);
});

test("my donations does not write either", async () => {
  const donor = await makeDonor();
  const donation = await makeExpiredDonation(donor._id);

  const { res } = fakeRes();
  await donationService.myDonations(fakeReq({ query: {}, user: donor }), res);

  const row = await DonationModel.findById(donation._id).lean();
  assert.equal(row?.status, DonationStatusEnum.Available);
});

test("the maintenance job is still what expires them", async () => {
  const donor = await makeDonor();
  const donation = await makeExpiredDonation(donor._id);

  await expireOldDonations();

  const row = await DonationModel.findById(donation._id).lean();
  assert.equal(row?.status, DonationStatusEnum.Expired);
});

test("a donation that is still in date is left alone by the job", async () => {
  const donor = await makeDonor();

  const fresh = await DonationModel.create({
    title: "Fresh rice",
    description: "cooked tonight",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 8,
    pickupAddress: "Cairo",
    location: { lat: 30.05, lng: 31.24 },
    preparedAt: new Date(Date.now() - HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() - HOUR / 2),
    expiresAt: new Date(Date.now() + 4 * HOUR),
    createdBy: donor._id,
  });

  await expireOldDonations();

  const row = await DonationModel.findById(fresh._id).lean();
  assert.equal(row?.status, DonationStatusEnum.Available);
});
