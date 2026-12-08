import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import { RoleEnum } from "../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import { reconcileDonationStates } from "../Utils/reconcile";

const TEST_URI =
  process.env.TEST_MONGO_URI ??
  "mongodb://127.0.0.1:27017/smart_food_rescue_test";

const HOUR = 60 * 60 * 1000;
// الدالة بتسيب 2 دقيقة فاصل، فبنبعتلها وقت في المستقبل بدل ما نستنى
const later = (): Date => new Date(Date.now() + 10 * 60 * 1000);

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

const makeUser = async (role: RoleEnum) =>
  UserModel.create({
    firstName: "Test",
    lastName: role,
    email: `${role}-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role,
  });

const setup = async (
  donationStatus: DonationStatusEnum,
  requestStatus: RequestStatusEnum,
) => {
  const donor = await makeUser(RoleEnum.Donor);
  const charity = await makeUser(RoleEnum.Charity);

  const donation = await DonationModel.create({
    title: "Cooked rice",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 31.23 },
    preparedAt: new Date(Date.now() - 2 * HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + 6 * HOUR),
    createdBy: donor._id,
    status: donationStatus,
    acceptedBy: charity._id,
  });

  await RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status: requestStatus,
    timeline: [],
  });

  return donation;
};

test("a delivered request closes a donation that stayed reserved", async () => {
  const donation = await setup(
    DonationStatusEnum.Reserved,
    RequestStatusEnum.Delivered,
  );

  const result = await reconcileDonationStates(later());
  const fresh = await DonationModel.findById(donation._id);

  assert.equal(result.completedDonations, 1);
  assert.equal(fresh?.status, DonationStatusEnum.Completed);
});

test("a reserved donation whose request was cancelled becomes available again", async () => {
  const donation = await setup(
    DonationStatusEnum.Reserved,
    RequestStatusEnum.Cancelled,
  );

  const result = await reconcileDonationStates(later());
  const fresh = await DonationModel.findById(donation._id);

  assert.equal(result.releasedDonations, 1);
  assert.equal(fresh?.status, DonationStatusEnum.Available);
  assert.equal(fresh?.acceptedBy, undefined);
});

test("a reserved donation with an accepted request is left alone", async () => {
  const donation = await setup(
    DonationStatusEnum.Reserved,
    RequestStatusEnum.Accepted,
  );

  const result = await reconcileDonationStates(later());
  const fresh = await DonationModel.findById(donation._id);

  assert.deepEqual(result, {
    completedDonations: 0,
    releasedDonations: 0,
    reopenedDonations: 0,
  });
  assert.equal(fresh?.status, DonationStatusEnum.Reserved);
});

test("a completed donation whose request is still picked up is reopened", async () => {
  const donation = await setup(
    DonationStatusEnum.Completed,
    RequestStatusEnum.PickedUp,
  );

  const result = await reconcileDonationStates(later());
  const fresh = await DonationModel.findById(donation._id);

  assert.equal(result.reopenedDonations, 1);
  assert.equal(fresh?.status, DonationStatusEnum.Reserved);
});

test("recent changes are not touched", async () => {
  await setup(DonationStatusEnum.Reserved, RequestStatusEnum.Cancelled);

  const result = await reconcileDonationStates(new Date());

  assert.equal(result.releasedDonations, 0);
});
