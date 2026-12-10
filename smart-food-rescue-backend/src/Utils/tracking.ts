import { RequestStatusEnum } from "./enums/donation.enum";

// حالات التتبع اللي المستخدم بيشوفها في شاشة الطلب
export type TrackingStageKey =
  | "Requested"
  | "Accepted"
  | "PickupScheduled"
  | "PickupConfirmed"
  | "PickedUp"
  | "Delivered"
  | "Cancelled"
  | "Rejected";

// الخطوة الجاية على المستخدم (الفرونت بيترجمها للغته)
export type TrackingNextStepKey =
  | "waitForDonor"
  | "schedulePickup"
  | "confirmPickupTime"
  | "confirmPickup"
  | "deliver"
  | "rate"
  | "done"
  | "cancelled"
  | "rejected";

export interface ITrackingStage {
  key: TrackingStageKey;
  at: Date | null;
  done: boolean;
}

export interface ITracking {
  stage: TrackingStageKey;
  stages: ITrackingStage[];
  nextStep: TrackingNextStepKey;
  scheduledAt: Date | null;
  // الموعد عدّى والهامش خلص والطلب لسه مااتستلمش
  overdue: boolean;
}

interface ITrackableRequest {
  status: RequestStatusEnum;
  createdAt?: Date;
  timeline?: Array<{ status: RequestStatusEnum; at: Date }>;
  pickup?: { scheduledAt: Date; windowMinutes?: number; confirmedAt?: Date } | null;
  pickupConfirmedAt?: Date;
  rating?: { stars: number } | null;
}

const atOf = (
  request: ITrackableRequest,
  status: RequestStatusEnum,
): Date | null => {
  const entry = request.timeline?.find((item) => item.status === status);
  return entry?.at ?? null;
};

// بنبني خط التتبع من البيانات المخزنة نفسها، مش من حالة واحدة،
// عشان المستخدم يشوف كل خطوة ووقتها.
export const buildTracking = ({
  request,
  now = new Date(),
}: {
  request: ITrackableRequest;
  now?: Date;
}): ITracking => {
  const requested = request.createdAt ?? atOf(request, RequestStatusEnum.Pending);
  const accepted = atOf(request, RequestStatusEnum.Accepted);
  const scheduled = request.pickup?.scheduledAt ?? null;
  const confirmed = request.pickup?.confirmedAt ?? null;
  const pickedUp =
    request.pickupConfirmedAt ?? atOf(request, RequestStatusEnum.PickedUp);
  const delivered = atOf(request, RequestStatusEnum.Delivered);
  const cancelled = atOf(request, RequestStatusEnum.Cancelled);
  const rejected = atOf(request, RequestStatusEnum.Rejected);

  const stages: ITrackingStage[] = [
    { key: "Requested", at: requested ?? null, done: Boolean(requested) },
    { key: "Accepted", at: accepted, done: Boolean(accepted) },
    { key: "PickupScheduled", at: scheduled, done: Boolean(scheduled) },
    { key: "PickupConfirmed", at: confirmed, done: Boolean(confirmed) },
    { key: "PickedUp", at: pickedUp, done: Boolean(pickedUp) },
    { key: "Delivered", at: delivered, done: Boolean(delivered) },
  ];

  let stage: TrackingStageKey = "Requested";

  if (request.status === RequestStatusEnum.Cancelled) stage = "Cancelled";
  else if (request.status === RequestStatusEnum.Rejected) stage = "Rejected";
  else if (request.status === RequestStatusEnum.Delivered) stage = "Delivered";
  else if (request.status === RequestStatusEnum.PickedUp) stage = "PickedUp";
  else if (request.status === RequestStatusEnum.Accepted)
    stage = confirmed ? "PickupConfirmed" : scheduled ? "PickupScheduled" : "Accepted";

  let nextStep: TrackingNextStepKey = "waitForDonor";

  if (request.status === RequestStatusEnum.Pending) nextStep = "waitForDonor";
  else if (request.status === RequestStatusEnum.Accepted)
    nextStep = !scheduled
      ? "schedulePickup"
      : confirmed
        ? "confirmPickup"
        : "confirmPickupTime";
  else if (request.status === RequestStatusEnum.PickedUp) nextStep = "deliver";
  else if (request.status === RequestStatusEnum.Delivered)
    nextStep = request.rating ? "done" : "rate";
  else if (request.status === RequestStatusEnum.Cancelled) nextStep = "cancelled";
  else if (request.status === RequestStatusEnum.Rejected) nextStep = "rejected";

  const deadline =
    scheduled !== null
      ? scheduled.getTime() + (request.pickup?.windowMinutes ?? 60) * 60 * 1000
      : null;

  const overdue =
    request.status === RequestStatusEnum.Accepted &&
    deadline !== null &&
    now.getTime() > deadline;

  return {
    stage,
    stages,
    nextStep,
    scheduledAt: scheduled,
    overdue,
  };
};
