import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import donationService from "../Modules/Donation/donation.service";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import { RoleEnum, VerificationStatusEnum } from "../Utils/enums/user.enum";
import {
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import { fakeReq, fakeRes, testDbUri } from "./helpers";

const TEST_URI = testDbUri("round8-privacy");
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

const makeDonor = () =>
  UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `donor-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Donor,
    phone: "+201000000001",
    address: "12 Nile street, Cairo",
  });

const makeCharity = () =>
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
    location: { lat: 30.04, lng: 31.23 },
  });

const makeDonation = (donorId: Types.ObjectId) =>
  DonationModel.create({
    title: "Rice",
    description: "cooked rice",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 5,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 31.23 },
    preparedAt: new Date(Date.now() - 2 * HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + 4 * HOUR),
    createdBy: donorId,
  });

type Creator = { phone?: string; address?: string; firstName?: string };

test("a charity browsing donations does not receive the donor's phone or address", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  await makeDonation(donor._id);

  const { res, out } = fakeRes();
  await donationService.listDonations(
    fakeReq({ user: charity, query: {} as Record<string, string> }),
    res,
  );

  const rows = (
    out.body as { data: { donations: Array<{ createdBy: Creator }> } }
  ).data.donations;

  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.createdBy.phone, undefined);
  assert.equal(rows[0]?.createdBy.address, undefined);
  // الاسم لسه موجود عشان الواجهة تعرضه
  assert.equal(rows[0]?.createdBy.firstName, "Donor");
});

test("the donation details page does not leak the donor's contact either", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  const { res, out } = fakeRes();
  await donationService.getDonationById(
    fakeReq({ user: charity, params: { donationId: donation._id.toString() } }),
    res,
  );

  const row = (
    out.body as { data: { donation: { createdBy: Creator } } }
  ).data.donation;

  assert.equal(row.createdBy.phone, undefined);
  assert.equal(row.createdBy.address, undefined);
});
