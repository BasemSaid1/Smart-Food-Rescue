import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import {
  classifyCancelReason,
  normalizeReason,
  summarizeCancelReasons,
} from "../Utils/cancel-reasons";
import { CancelReasonCodeEnum } from "../Utils/enums/cancel-reason.enum";
import adminService from "../Modules/Admin/admin.service";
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
import { fakeReq, fakeRes, testDbUri } from "./helpers";

const TEST_URI = testDbUri("cancel-reasons");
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

test("english free text lands on the right code", () => {
  assert.equal(
    classifyCancelReason("Donor could not keep it"),
    CancelReasonCodeEnum.DonorCouldNotKeep,
  );
  assert.equal(
    classifyCancelReason("The food was no longer safe to hand out"),
    CancelReasonCodeEnum.FoodNoLongerSafe,
  );
  assert.equal(
    classifyCancelReason("The pickup time was too late for us"),
    CancelReasonCodeEnum.PickupTimeMismatch,
  );
  assert.equal(
    classifyCancelReason("No vehicle to move the food today"),
    CancelReasonCodeEnum.CharityCouldNotCollect,
  );
  assert.equal(
    classifyCancelReason("We already received enough, not needed"),
    CancelReasonCodeEnum.NoLongerNeeded,
  );
  assert.equal(
    classifyCancelReason("Duplicate request by mistake"),
    CancelReasonCodeEnum.DuplicateRequest,
  );
  assert.equal(
    classifyCancelReason("Another charity was selected"),
    CancelReasonCodeEnum.CharitySelected,
  );
});

test("arabic free text is matched after normalising it", () => {
  // تشكيل وألف بأشكال مختلفة: لازم يتقروا زي بعض
  assert.equal(
    classifyCancelReason("الأكل اتلِف ومابقاش صالح"),
    CancelReasonCodeEnum.FoodNoLongerSafe,
  );
  assert.equal(
    classifyCancelReason("الميعاد مش مناسب، الاستلام متأخر"),
    CancelReasonCodeEnum.PickupTimeMismatch,
  );
  assert.equal(
    classifyCancelReason("مفيش عربية تنقل الأكل"),
    CancelReasonCodeEnum.CharityCouldNotCollect,
  );
  assert.equal(
    classifyCancelReason("مش محتاجين الكمية دي"),
    CancelReasonCodeEnum.NoLongerNeeded,
  );
  assert.equal(classifyCancelReason("طلب مكرر"), CancelReasonCodeEnum.DuplicateRequest);
});

test("normalizeReason strips tashkeel and unifies letters", () => {
  assert.equal(normalizeReason("الأكلُ اتلِف!"), "الاكل اتلف");
});

test("text nobody can place falls back to OTHER", () => {
  assert.equal(classifyCancelReason("asdfgh"), CancelReasonCodeEnum.Other);
  assert.equal(classifyCancelReason("   "), CancelReasonCodeEnum.Other);
});

test("the summary merges codes, keeps the top text and a sample for OTHER", () => {
  const summary = summarizeCancelReasons([
    { _id: "Donor could not keep it", count: 4 },
    { _id: "Restaurant closed early", count: 2 },
    { _id: "The food went bad", count: 3 },
    { _id: "blah blah random text", count: 1 },
    { _id: "", count: 9 },
  ]);

  const donor = summary.find(
    (row) => row.code === CancelReasonCodeEnum.DonorCouldNotKeep,
  );
  assert.equal(donor?.count, 6);
  assert.equal(donor?.reason, "Donor could not keep it");

  const other = summary.find((row) => row.code === CancelReasonCodeEnum.Other);
  assert.equal(other?.count, 1);
  assert.equal(other?.sample, "blah blah random text");

  // sample للنص الحر بس
  assert.equal("sample" in (donor ?? {}), false);

  // الأعلى تكرارا الأول
  assert.equal(summary[0]?.code, CancelReasonCodeEnum.DonorCouldNotKeep);
});

test("a long free text sample is cut, not dropped", () => {
  const long = "x".repeat(300);
  const [row] = summarizeCancelReasons([{ _id: long, count: 1 }]);

  assert.equal(row?.code, CancelReasonCodeEnum.Other);
  assert.equal(row?.sample?.length, 120);
  assert.ok(row?.sample?.endsWith("…"));
});

test("admin stats returns codes with counts, not free text", async () => {
  const admin = await UserModel.create({
    firstName: "Admin",
    lastName: "One",
    email: "admin@test.local",
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Admin,
  });

  const donor = await UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `donor-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Donor,
  });

  const charity = await UserModel.create({
    firstName: "Charity",
    lastName: "One",
    email: `charity-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Charity,
    organizationName: "Test Food Bank",
  });

  const donation = await DonationModel.create({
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
    createdBy: donor._id,
  });

  const reasons = [
    "Donor could not keep it",
    "Donor could not keep it",
    "مفيش عربية تنقل الأكل",
    "something nobody can classify",
  ];

  for (const reason of reasons) {
    await RequestModel.create({
      donationId: donation._id,
      charityId: charity._id,
      donorId: donor._id,
      status: RequestStatusEnum.Cancelled,
      cancellationReason: reason,
      cancelledAt: new Date(),
      timeline: [{ status: RequestStatusEnum.Cancelled, at: new Date() }],
    });
  }

  await DonationModel.create({
    title: "Old bread",
    description: "bakery",
    category: FoodCategoryEnum.Bakery,
    quantityKg: 3,
    pickupAddress: "Cairo",
    location: { lat: 30.04, lng: 31.23 },
    preparedAt: new Date(Date.now() - 2 * HOUR),
    storageType: StorageTypeEnum.Ambient,
    availableFrom: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + 4 * HOUR),
    createdBy: donor._id,
    status: DonationStatusEnum.Cancelled,
    cancellationReason: "The food was no longer safe",
  });

  const { res, out } = fakeRes();
  await adminService.getStats(fakeReq({ user: admin }), res);

  const rows = (
    out.body as {
      data: {
        cancellationReasons: Array<{ code: string; count: number; sample?: string }>;
      };
    }
  ).data.cancellationReasons;

  const byCode = new Map(rows.map((row) => [row.code, row]));

  assert.equal(byCode.get(CancelReasonCodeEnum.DonorCouldNotKeep)?.count, 2);
  assert.equal(byCode.get(CancelReasonCodeEnum.CharityCouldNotCollect)?.count, 1);
  assert.equal(byCode.get(CancelReasonCodeEnum.FoodNoLongerSafe)?.count, 1);
  assert.equal(byCode.get(CancelReasonCodeEnum.Other)?.count, 1);
  assert.equal(
    byCode.get(CancelReasonCodeEnum.Other)?.sample,
    "something nobody can classify",
  );
});
