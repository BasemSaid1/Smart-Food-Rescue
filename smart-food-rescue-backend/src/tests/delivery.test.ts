import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose, { Types } from "mongoose";
import requestService from "../Modules/Request/request.service";
import donationService from "../Modules/Donation/donation.service";
import adminService from "../Modules/Admin/admin.service";
import { UserModel } from "../DB/Models/user.model";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import {
  AuditActionEnum,
  AuditLogModel,
} from "../DB/Models/audit-log.model";
import { CharityNeedModel } from "../DB/Models/charity-need.model";
import { RoleEnum, VerificationStatusEnum } from "../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";
import {
  errorMessageOf,
  errorStatus,
  fakeReq,
  fakeRes,
  testDbUri,
} from "./helpers";

const TEST_URI = testDbUri("delivery");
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
    CharityNeedModel.deleteMany({}),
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

// طلب مقبول جاهز لتحديد موعد الاستلام
const makeAcceptedRequest = async ({
  status = RequestStatusEnum.Accepted,
}: { status?: RequestStatusEnum } = {}) => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  await DonationModel.updateOne(
    { _id: donation._id },
    {
      $set: {
        status: DonationStatusEnum.Reserved,
        acceptedBy: charity._id,
      },
    },
  );

  const request = await RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status,
    openKey: `${donation._id.toString()}:${charity._id.toString()}`,
    pickupCode: "1234",
    timeline: [
      { status: RequestStatusEnum.Pending, at: new Date(Date.now() - HOUR) },
      ...(status === RequestStatusEnum.Accepted
        ? [{ status: RequestStatusEnum.Accepted, at: new Date() }]
        : []),
    ],
  });

  return { donor, charity, donation, request };
};

test("the charity schedules a pickup and the tracking shows the time", async () => {
  const { charity, request } = await makeAcceptedRequest();
  const { res, out } = fakeRes();

  const scheduledAt = new Date(Date.now() + 2 * HOUR);

  await requestService.schedulePickup(
    fakeReq({
      params: { requestId: request._id.toString() },
      body: { scheduledAt, windowMinutes: 30, note: "بعد الصلاة" },
      user: charity,
    }),
    res,
  );

  assert.equal(out.status, 200);
  const body = out.body as {
    data: {
      request: { pickup: { scheduledAt: Date; confirmedAt?: Date } };
      tracking: { stage: string; nextStep: string };
    };
  };

  assert.deepEqual(body.data.request.pickup.scheduledAt, scheduledAt);
  assert.equal(body.data.tracking.stage, "PickupScheduled");
  assert.equal(body.data.tracking.nextStep, "confirmPickupTime");

  const audit = await AuditLogModel.findOne({ action: AuditActionEnum.PICKUP_SCHEDULED });
  assert.ok(audit);
});

test("a pickup time after the donation expires is refused", async () => {
  const { charity, donation, request } = await makeAcceptedRequest();

  await assert.rejects(
    () =>
      requestService.schedulePickup(
        fakeReq({
          params: { requestId: request._id.toString() },
          body: {
            scheduledAt: new Date(donation.expiresAt.getTime() + HOUR),
            windowMinutes: 30,
          },
          user: charity,
        }),
        fakeRes().res,
      ),
    (error: unknown) => errorStatus(error) === 400,
  );
});

test("only the charity that accepted the request can schedule the pickup", async () => {
  const { donor, request } = await makeAcceptedRequest();

  await assert.rejects(
    () =>
      requestService.schedulePickup(
        fakeReq({
          params: { requestId: request._id.toString() },
          body: { scheduledAt: new Date(Date.now() + HOUR), windowMinutes: 30 },
          user: donor,
        }),
        fakeRes().res,
      ),
    (error: unknown) =>
      errorStatus(error) === 403 &&
      /Only the charity/.test(errorMessageOf(error)),
  );
});

test("the donor confirms the pickup time once", async () => {
  const { donor, charity, request } = await makeAcceptedRequest();

  await requestService.schedulePickup(
    fakeReq({
      params: { requestId: request._id.toString() },
      body: { scheduledAt: new Date(Date.now() + 2 * HOUR), windowMinutes: 30 },
      user: charity,
    }),
    fakeRes().res,
  );

  const { res, out } = fakeRes();

  await requestService.confirmPickup(
    fakeReq({
      params: { requestId: request._id.toString() },
      user: donor,
    }),
    res,
  );

  assert.equal(out.status, 200);
  const body = out.body as {
    data: { tracking: { stage: string; nextStep: string } };
  };

  assert.equal(body.data.tracking.stage, "PickupConfirmed");
  assert.equal(body.data.tracking.nextStep, "confirmPickup");

  await assert.rejects(
    () =>
      requestService.confirmPickup(
        fakeReq({
          params: { requestId: request._id.toString() },
          user: donor,
        }),
        fakeRes().res,
      ),
    (error: unknown) =>
      /already confirmed/.test(errorMessageOf(error)),
  );
});

test("proof of delivery needs at least one photo", async () => {
  const { charity, request } = await makeAcceptedRequest();

  await assert.rejects(
    () =>
      requestService.attachProof(
        fakeReq({
          params: { requestId: request._id.toString() },
          body: {},
          user: charity,
          files: [],
        }),
        fakeRes().res,
      ),
    (error: unknown) =>
      errorStatus(error) === 400 &&
      /at least one photo/.test(errorMessageOf(error)),
  );
});

test("the charity attaches proof photos and the audit log records it", async () => {
  const { charity, request } = await makeAcceptedRequest();
  const { res, out } = fakeRes();

  await requestService.attachProof(
    fakeReq({
      params: { requestId: request._id.toString() },
      body: { note: "اتسلم في المخزن" },
      user: charity,
      files: [{ finalPath: "proofs/one.png" }, { finalPath: "proofs/two.png" }],
    }),
    res,
  );

  assert.equal(out.status, 200);

  const stored = await RequestModel.findById(request._id).lean();
  assert.deepEqual(stored?.proofOfDelivery?.images, [
    "proofs/one.png",
    "proofs/two.png",
  ]);

  const audit = await AuditLogModel.findOne({ action: AuditActionEnum.PROOF_UPLOADED });
  assert.ok(audit);
  assert.equal((audit?.meta as { images?: number }).images, 2);
});

test("cancelling a request keeps the reason and releases the donation", async () => {
  const { charity, donation, request } = await makeAcceptedRequest();
  const { res, out } = fakeRes();

  await requestService.cancelRequest(
    fakeReq({
      params: { requestId: request._id.toString() },
      body: { reason: "الكمية مش كفاية للاحتياج" },
      user: charity,
    }),
    res,
  );

  assert.equal(out.status, 200);

  const stored = await RequestModel.findById(request._id).lean();
  assert.equal(stored?.status, RequestStatusEnum.Cancelled);
  assert.equal(stored?.cancellationReason, "الكمية مش كفاية للاحتياج");
  assert.equal(stored?.cancelledByRole, RoleEnum.Charity);
  assert.equal(stored?.openKey, undefined);

  const released = await DonationModel.findById(donation._id).lean();
  assert.equal(released?.status, DonationStatusEnum.Available);

  const audit = await AuditLogModel.findOne({ action: AuditActionEnum.REQUEST_CANCELLED });
  assert.equal(
    (audit?.meta as { reason?: string }).reason,
    "الكمية مش كفاية للاحتياج",
  );
});

test("a donation can be cancelled with a reason and keeps the reason", async () => {
  const donor = await makeDonor();
  const donation = await makeDonation(donor._id);
  const { res, out } = fakeRes();

  await donationService.cancelDonation(
    fakeReq({
      params: { donationId: donation._id.toString() },
      body: { reason: "الأكل اتوزع بنفسي" },
      user: donor,
    }),
    res,
  );

  assert.equal(out.status, 200);

  const stored = await DonationModel.findById(donation._id).lean();
  assert.equal(stored?.status, DonationStatusEnum.Cancelled);
  assert.equal(stored?.cancellationReason, "الأكل اتوزع بنفسي");

  const audit = await AuditLogModel.findOne({ action: AuditActionEnum.DONATION_CANCELLED });
  assert.ok(audit);
});

test("a donation with an open request cannot be cancelled", async () => {
  const donor = await makeDonor();
  const charity = await makeCharity();
  const donation = await makeDonation(donor._id);

  await RequestModel.create({
    donationId: donation._id,
    charityId: charity._id,
    donorId: donor._id,
    status: RequestStatusEnum.Pending,
    openKey: `${donation._id.toString()}:${charity._id.toString()}`,
    timeline: [{ status: RequestStatusEnum.Pending, at: new Date() }],
  });

  await assert.rejects(
    () =>
      donationService.cancelDonation(
        fakeReq({
          params: { donationId: donation._id.toString() },
          body: { reason: "مش عايز التبرع" },
          user: donor,
        }),
        fakeRes().res,
      ),
    (error: unknown) =>
      errorStatus(error) === 400 &&
      /open request/.test(errorMessageOf(error)),
  );
});

test("admin stats count delivery stages, proof gaps and audit events", async () => {
  const { request } = await makeAcceptedRequest();
  const admin = await UserModel.create({
    firstName: "Admin",
    lastName: "One",
    email: `admin-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    role: RoleEnum.Admin,
  });

  await RequestModel.updateOne(
    { _id: request._id },
    {
      $set: {
        status: RequestStatusEnum.Delivered,
        rating: { stars: 5, by: request.donorId, at: new Date() },
      },
    },
  );

  const { res, out } = fakeRes();
  await adminService.getStats(fakeReq({ user: admin }), res);

  const data = out.body as {
    data: {
      overview: {
        scheduledPickups: number;
        proofMissing: number;
        avgRating: number;
        needProfiles: number;
      };
      deliveryStages: Array<{ status: string; count: number }>;
    };
  };

  assert.equal(data.data.overview.proofMissing, 1);
  assert.equal(data.data.overview.avgRating, 5);
  assert.equal(data.data.overview.needProfiles, 0);

  const delivered = data.data.deliveryStages.find(
    (stage) => stage.status === RequestStatusEnum.Delivered,
  );
  assert.equal(delivered?.count, 1);
});

test("the admin audit list filters by action and returns the actor", async () => {
  const { charity, request } = await makeAcceptedRequest();
  const admin = await UserModel.create({
    firstName: "Admin",
    lastName: "One",
    email: `admin-${new Types.ObjectId().toString()}@test.local`,
    password: "Passw0rd!23",
    role: RoleEnum.Admin,
  });

  await requestService.schedulePickup(
    fakeReq({
      params: { requestId: request._id.toString() },
      body: { scheduledAt: new Date(Date.now() + 2 * HOUR), windowMinutes: 30 },
      user: charity,
    }),
    fakeRes().res,
  );

  const { res, out } = fakeRes();

  await adminService.listAuditLogs(
    fakeReq({ query: { action: AuditActionEnum.PICKUP_SCHEDULED }, user: admin }),
    res,
  );

  const body = out.body as {
    data: { total: number; logs: Array<{ actorId: { firstName: string } }> };
  };

  assert.equal(body.data.total, 1);
  assert.equal(body.data.logs[0]?.actorId.firstName, "Charity");
});

test("the need profile is saved per charity and shows in the audit log", async () => {
  const charity = await makeCharity();
  const { res, out } = fakeRes();

  await (
    await import("../Modules/Need/need.service")
  ).default.saveMyNeed(
    fakeReq({
      body: {
        foodTypes: [FoodCategoryEnum.Cooked],
        targetKgPerWeek: 120,
        areas: ["Cairo", "Giza"],
        dailyCapacityKg: 40,
      },
      user: charity,
    }),
    res,
  );

  assert.equal(out.status, 200);

  const stored = await CharityNeedModel.findOne({ charityId: charity._id }).lean();
  assert.deepEqual(stored?.foodTypes, [FoodCategoryEnum.Cooked]);
  assert.equal(stored?.targetKgPerWeek, 120);

  const audit = await AuditLogModel.findOne({ action: AuditActionEnum.NEED_UPDATED });
  assert.ok(audit);
});
