import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import { DonationModel } from "../DB/Models/donation.model";
import { findDonationCandidates } from "../Utils/geo/nearby";
import { distanceInKm } from "../Utils/geo/distance";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";

const TEST_URI =
  process.env.TEST_MONGO_URI ??
  "mongodb://127.0.0.1:27017/smart_food_rescue_test";

const HOUR = 60 * 60 * 1000;

const makeDonation = async (
  title: string,
  lat: number,
  lng: number,
  overrides: Record<string, unknown> = {},
) =>
  DonationModel.create({
    title,
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    location: { lat, lng },
    geo: { type: "Point", coordinates: [lng, lat] },
    preparedAt: new Date(Date.now() - HOUR),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + 6 * HOUR),
    status: DonationStatusEnum.Available,
    createdBy: new Types.ObjectId(),
    ...overrides,
  });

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
  await DonationModel.deleteMany({});
});

test("$geoNear returns the nearest donations first", async () => {
  await makeDonation("far", 30.12, 31.35);
  await makeDonation("near", 30.046, 31.236);
  await makeDonation("middle", 30.06, 31.28);

  const rows = await findDonationCandidates({
    near: { lat: 30.0444, lng: 31.2357 },
  });

  assert.deepEqual(
    rows.map((row) => row.title),
    ["near", "middle", "far"],
  );

  const first = rows[0];
  assert.ok(first);
  assert.ok(typeof first.geoDistanceMeters === "number");

  // Haversine للعرض لسه شغال ومتوافق مع ترتيب $geoNear
  const haversine = distanceInKm({
    from: { lat: 30.0444, lng: 31.2357 },
    to: first.location,
  });
  assert.ok(haversine < 1);
});

test("$geoNear keeps the availability filters", async () => {
  await makeDonation("expired", 30.046, 31.236, {
    expiresAt: new Date(Date.now() - HOUR),
  });
  await makeDonation("reserved", 30.047, 31.237, {
    status: DonationStatusEnum.Reserved,
  });
  await makeDonation("available", 30.048, 31.238);

  const rows = await findDonationCandidates({
    near: { lat: 30.0444, lng: 31.2357 },
  });

  assert.deepEqual(
    rows.map((row) => row.title),
    ["available"],
  );
});

test("without a charity location the lookup still returns candidates", async () => {
  await makeDonation("anywhere", 30.046, 31.236);

  const rows = await findDonationCandidates({ near: undefined });

  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.title, "anywhere");
});
