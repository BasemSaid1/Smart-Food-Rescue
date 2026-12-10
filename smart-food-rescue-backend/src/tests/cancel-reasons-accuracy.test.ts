import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import {
  classifyCancelReason,
  sanitizeFreeText,
  summarizeCancelReasons,
} from "../Utils/cancel-reasons";
import { CancelReasonCodeEnum } from "../Utils/enums/cancel-reason.enum";
import adminService from "../Modules/Admin/admin.service";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import {
  AuditActionEnum,
  AuditEntityEnum,
  AuditLogModel,
} from "../DB/Models/audit-log.model";
import { RoleEnum } from "../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import { writeAudit } from "../Utils/audit/audit";
import { fakeReq, fakeRes, testDbUri } from "./helpers";

const TEST_URI = testDbUri("cancel-reasons-accuracy");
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
    AuditLogModel.deleteMany({}),
  ]);
});

const makeAdmin = () =>
  UserModel.create({
    firstName: "Admin",
    lastName: "One",
    email: `admin-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Admin,
  });

const makeDonor = () =>
  UserModel.create({
    firstName: "Donor",
    lastName: "One",
    email: `donor-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    confirmedAt: new Date(),
    role: RoleEnum.Donor,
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
  });

const makeDonation = (donorId: Types.ObjectId, status = DonationStatusEnum.Available) =>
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
    status,
  });

test("generic english words no longer push a reason into a wrong code", () => {
  // "late" جوه "translate" و"time" جوه "sometimes" كانوا بيصنفوا غلط
  assert.equal(classifyCancelReason("We translate the text"), CancelReasonCodeEnum.Other);
  assert.equal(classifyCancelReason("Sometimes we have extra food"), CancelReasonCodeEnum.Other);
  assert.equal(classifyCancelReason("The chocolate was fine"), CancelReasonCodeEnum.Other);
});

test("positive or unclear statements are not cancellations", () => {
  // "مفتوح" و"open" كانوا بيتصنفوا DONOR_COULD_NOT_KEEP بالغلط
  assert.equal(classifyCancelReason("المطعم مفتوح"), CancelReasonCodeEnum.Other);
  assert.equal(classifyCancelReason("The shop is open"), CancelReasonCodeEnum.Other);
  assert.equal(classifyCancelReason("closed"), CancelReasonCodeEnum.Other);
  assert.equal(classifyCancelReason("time"), CancelReasonCodeEnum.Other);
});

test("two different reasons in one text are not guessed, they go to OTHER", () => {
  assert.equal(
    classifyCancelReason("المطعم قافل ومفيش عربية تنقل الأكل"),
    CancelReasonCodeEnum.Other,
  );
  assert.equal(
    classifyCancelReason("The shop was closed and we had no vehicle"),
    CancelReasonCodeEnum.Other,
  );
});

test("one specific reason still lands on its own code", () => {
  const cases: Array<[string, CancelReasonCodeEnum]> = [
    ["Another charity was selected", CancelReasonCodeEnum.CharitySelected],
    ["Duplicate request by mistake", CancelReasonCodeEnum.DuplicateRequest],
    ["The food went bad", CancelReasonCodeEnum.FoodNoLongerSafe],
    ["No vehicle to move the food", CancelReasonCodeEnum.CharityCouldNotCollect],
    ["The pickup time was too late for us", CancelReasonCodeEnum.PickupTimeMismatch],
    ["We already received enough", CancelReasonCodeEnum.NoLongerNeeded],
    ["The restaurant was closed", CancelReasonCodeEnum.DonorCouldNotKeep],
    ["مفيش عربية تنقل الأكل", CancelReasonCodeEnum.CharityCouldNotCollect],
    ["الميعاد مش مناسب", CancelReasonCodeEnum.PickupTimeMismatch],
    ["طلب مكرر", CancelReasonCodeEnum.DuplicateRequest],
  ];

  for (const [text, code] of cases) assert.equal(classifyCancelReason(text), code, text);
});

test("free text is cleaned of e-mails, phone numbers and long numbers", () => {
  const cleaned = sanitizeFreeText(
    "اتصلوا على 01012345678 أو ahmed.ali@example.com، رقم الطلب 123456789012",
  );

  assert.equal(cleaned.includes("01012345678"), false);
  assert.equal(cleaned.includes("ahmed.ali@example.com"), false);
  assert.equal(cleaned.includes("123456789012"), false);
  assert.match(cleaned, /\[phone\]/);
  assert.match(cleaned, /\[email\]/);
});

test("cleaning keeps dates and quantities useful for the admin", () => {
  const cleaned = sanitizeFreeText("الاستلام اتأجل من 2026-12-10 والكمية 50 كجم");

  assert.match(cleaned, /2026-12-10/);
  assert.match(cleaned, /50/);
});

test("a long free text is capped, and control characters are removed", () => {
  const cleaned = sanitizeFreeText(`نص\u0000فيه\u200bمحارف مخفية ${"x".repeat(400)}`);

  assert.equal(cleaned.length, 300);
  assert.equal(/[\u0000\u200b]/.test(cleaned), false);
});

test("the summary classifies every row before it cuts anything", () => {
  // 60 سبب مختلف: 52 منهم OTHER و3 أسباب سلامة الغذاء. القص قبل التصنيف
  // كان بيخلي أسباب السلامة (الأقل تكرارًا) تختفي من الإحصائيات
  const rows = [
    ...Array.from({ length: 52 }, (_, index) => ({
      _id: `سبب غير واضح رقم ${index}`,
      count: 2,
    })),
    { _id: "الأكل بايت", count: 1 },
    { _id: "الأكل فسد", count: 1 },
    { _id: "مش صالح للأكل", count: 1 },
  ];

  const summary = summarizeCancelReasons(rows);
  const byCode = new Map(summary.map((row) => [row.code, row.count]));

  assert.equal(byCode.get(CancelReasonCodeEnum.FoodNoLongerSafe), 3);
  assert.equal(byCode.get(CancelReasonCodeEnum.Other), 104);
  assert.equal(
    summary.reduce((sum, row) => sum + row.count, 0),
    107,
  );
});

test("admin stats count every cancelled record, including rare reasons", async () => {
  const admin = await makeAdmin();
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  const base = {
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status: RequestStatusEnum.Cancelled,
    cancelledAt: new Date(),
  };

  // 104 طلب على أسباب OTHER متكررة، و3 على أسباب سلامة الغذاء النادرة
  const rows = [
    ...Array.from({ length: 52 }, (_, index) =>
      Array.from({ length: 2 }, () => ({
        ...base,
        cancellationReason: `سبب غير واضح رقم ${index}`,
      })),
    ).flat(),
    ...["الأكل بايت", "الأكل فسد", "مش صالح للأكل"].map((reason) => ({
      ...base,
      cancellationReason: reason,
    })),
  ];

  await RequestModel.insertMany(rows);

  const { res, out } = fakeRes();
  await adminService.getStats(fakeReq({ user: admin }), res);

  const data = (
    out.body as {
      data: {
        cancellationReasons: Array<{ code: string; count: number }>;
      };
    }
  ).data;

  const byCode = new Map(
    data.cancellationReasons.map((row) => [row.code, row.count]),
  );

  assert.equal(byCode.get(CancelReasonCodeEnum.Other), 104);
  assert.equal(byCode.get(CancelReasonCodeEnum.FoodNoLongerSafe), 3);
  assert.equal(
    data.cancellationReasons.reduce((sum, row) => sum + row.count, 0),
    rows.length,
  );
});

test("admin stats hide personal data written in a free text reason", async () => {
  const admin = await makeAdmin();
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  await RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status: RequestStatusEnum.Cancelled,
    cancellationReason: "كلموني على 01012345678 أو donor@test.local",
    cancelledAt: new Date(),
  });

  const { res, out } = fakeRes();
  await adminService.getStats(fakeReq({ user: admin }), res);

  const rows = (
    out.body as {
      data: {
        cancellationReasons: Array<{ code: string; reason: string; sample?: string }>;
      };
    }
  ).data.cancellationReasons;

  const text = rows.map((row) => row.sample ?? row.reason).join(" ");
  assert.equal(text.includes("01012345678"), false);
  assert.equal(text.includes("donor@test.local"), false);
});

test("cancelled donations in the stats match what the admin list shows", async () => {
  const admin = await makeAdmin();
  const donor = await makeDonor();

  // واحد ملغي عادي، وواحد محذوف (freezedAt) مش ظاهر في القايمة
  await makeDonation(donor._id, DonationStatusEnum.Cancelled);
  const deleted = await makeDonation(donor._id, DonationStatusEnum.Cancelled);
  await DonationModel.updateOne(
    { _id: deleted._id },
    { $set: { freezedAt: new Date() } },
  );

  const { res, out } = fakeRes();
  await adminService.getStats(fakeReq({ user: admin }), res);

  const overview = (
    out.body as { data: { overview: { cancelledDonations: number } } }
  ).data.overview;

  assert.equal(overview.cancelledDonations, 1);
});

test("the audit log shows a sanitised reason, not the raw user text", async () => {
  const admin = await makeAdmin();
  const donor = await makeDonor();

  await writeAudit({
    actorId: donor._id,
    actorRole: RoleEnum.Donor,
    action: AuditActionEnum.REQUEST_CANCELLED,
    entityType: AuditEntityEnum.Request,
    entityId: new Types.ObjectId(),
    meta: { reason: "اتصل بيا على 01098765432 أو mail@test.local" },
  });

  const { res, out } = fakeRes();
  await adminService.listAuditLogs(
    fakeReq({ user: admin, query: {} as Record<string, string> }),
    res,
  );

  const logs = (
    out.body as { data: { logs: Array<{ meta?: { reason?: string } }> } }
  ).data.logs;

  const reason = logs[0]?.meta?.reason ?? "";
  assert.equal(reason.includes("01098765432"), false);
  assert.equal(reason.includes("mail@test.local"), false);
  assert.match(reason, /\[phone\]/);
});
