import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTracking } from "../Utils/tracking";
import { RequestStatusEnum } from "../Utils/enums/donation.enum";

// خط التتبع اللي بيظهر للمستخدم في شاشة الطلب
const NOW = new Date("2026-05-01T10:00:00.000Z");
const EARLIER = new Date("2026-05-01T08:00:00.000Z");

const baseRequest = {
  status: RequestStatusEnum.Pending,
  createdAt: EARLIER,
  timeline: [{ status: RequestStatusEnum.Pending, at: EARLIER }],
};

test("a pending request waits for the donor and has no pickup yet", () => {
  const tracking = buildTracking({ request: baseRequest, now: NOW });

  assert.equal(tracking.stage, "Requested");
  assert.equal(tracking.nextStep, "waitForDonor");
  assert.equal(tracking.scheduledAt, null);
  assert.equal(tracking.overdue, false);
  assert.equal(tracking.stages.length, 6);
  assert.equal(tracking.stages[0]?.done, true);
  assert.equal(tracking.stages[1]?.done, false);
});

test("an accepted request without a pickup asks the charity to schedule", () => {
  const tracking = buildTracking({
    request: {
      ...baseRequest,
      status: RequestStatusEnum.Accepted,
      timeline: [
        { status: RequestStatusEnum.Pending, at: EARLIER },
        { status: RequestStatusEnum.Accepted, at: NOW },
      ],
    },
    now: NOW,
  });

  assert.equal(tracking.stage, "Accepted");
  assert.equal(tracking.nextStep, "schedulePickup");
});

test("a scheduled pickup waits for the donor to confirm the time", () => {
  const scheduledAt = new Date("2026-05-01T12:00:00.000Z");

  const tracking = buildTracking({
    request: {
      ...baseRequest,
      status: RequestStatusEnum.Accepted,
      pickup: { scheduledAt, windowMinutes: 30 },
    },
    now: NOW,
  });

  assert.equal(tracking.stage, "PickupScheduled");
  assert.equal(tracking.nextStep, "confirmPickupTime");
  assert.deepEqual(tracking.scheduledAt, scheduledAt);
  assert.equal(tracking.overdue, false);
});

test("a confirmed pickup asks for the pickup code", () => {
  const scheduledAt = new Date("2026-05-01T12:00:00.000Z");

  const tracking = buildTracking({
    request: {
      ...baseRequest,
      status: RequestStatusEnum.Accepted,
      pickup: {
        scheduledAt,
        windowMinutes: 30,
        confirmedAt: new Date("2026-05-01T09:00:00.000Z"),
      },
    },
    now: NOW,
  });

  assert.equal(tracking.stage, "PickupConfirmed");
  assert.equal(tracking.nextStep, "confirmPickup");
});

test("an accepted pickup whose window passed is marked overdue", () => {
  const tracking = buildTracking({
    request: {
      ...baseRequest,
      status: RequestStatusEnum.Accepted,
      pickup: {
        scheduledAt: new Date("2026-05-01T07:00:00.000Z"),
        windowMinutes: 30,
        confirmedAt: new Date("2026-05-01T06:00:00.000Z"),
      },
    },
    now: NOW,
  });

  assert.equal(tracking.overdue, true);
});

test("a delivered request asks for a rating until it is rated", () => {
  const delivered = buildTracking({
    request: {
      ...baseRequest,
      status: RequestStatusEnum.Delivered,
      timeline: [
        { status: RequestStatusEnum.Pending, at: EARLIER },
        { status: RequestStatusEnum.Accepted, at: NOW },
        { status: RequestStatusEnum.Delivered, at: NOW },
      ],
    },
    now: NOW,
  });

  assert.equal(delivered.stage, "Delivered");
  assert.equal(delivered.nextStep, "rate");

  const rated = buildTracking({
    request: {
      ...baseRequest,
      status: RequestStatusEnum.Delivered,
      timeline: [
        { status: RequestStatusEnum.Pending, at: EARLIER },
        { status: RequestStatusEnum.Delivered, at: NOW },
      ],
      rating: { stars: 5 },
    },
    now: NOW,
  });

  assert.equal(rated.nextStep, "done");
});

test("cancelled and rejected requests end the tracking line", () => {
  const cancelled = buildTracking({
    request: { ...baseRequest, status: RequestStatusEnum.Cancelled },
    now: NOW,
  });

  assert.equal(cancelled.stage, "Cancelled");
  assert.equal(cancelled.nextStep, "cancelled");
  assert.equal(cancelled.overdue, false);

  const rejected = buildTracking({
    request: { ...baseRequest, status: RequestStatusEnum.Rejected },
    now: NOW,
  });

  assert.equal(rejected.stage, "Rejected");
  assert.equal(rejected.nextStep, "rejected");
});
