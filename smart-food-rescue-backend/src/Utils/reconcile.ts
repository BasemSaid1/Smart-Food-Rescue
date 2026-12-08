import { Types } from "mongoose";
import { DonationModel } from "../DB/Models/donation.model";
import { RequestModel } from "../DB/Models/request.model";
import { DonationStatusEnum, RequestStatusEnum } from "./enums/donation.enum";

// مونجو المحلي standalone مافيهوش transactions، فالعمليات اللي بتلمس الطلب
// والتبرع بتتعمل بترتيب آمن مع تعويض. ولو التعويض نفسه فشل (انقطاع مثلا)،
// المهمة دي بتكتشف الحالات المتعارضة وتصلّحها. بنسيب 2 دقيقة فاصل عشان مانلمسش
// عملية لسه شغالة.
const GRACE_MS = 2 * 60 * 1000;
const BATCH = 200;

export interface IReconcileResult {
  completedDonations: number;
  releasedDonations: number;
  reopenedDonations: number;
}

export const reconcileDonationStates = async (
  now: Date = new Date(),
): Promise<IReconcileResult> => {
  const cutoff = new Date(now.getTime() - GRACE_MS);
  const donationsCollection = DonationModel.collection.name;
  const requestsCollection = RequestModel.collection.name;

  // 1) طلب Delivered والتبرع لسه Reserved لنفس الجمعية: التبرع لازم يتقفل
  const deliveredRows = await RequestModel.aggregate<{
    donationId: Types.ObjectId;
    charityId: Types.ObjectId;
    updatedAt: Date;
  }>([
    {
      $match: {
        status: RequestStatusEnum.Delivered,
        updatedAt: { $lt: cutoff },
      },
    },
    {
      $lookup: {
        from: donationsCollection,
        localField: "donationId",
        foreignField: "_id",
        as: "donation",
      },
    },
    { $unwind: "$donation" },
    {
      $match: {
        "donation.status": DonationStatusEnum.Reserved,
        $expr: { $eq: ["$donation.acceptedBy", "$charityId"] },
      },
    },
    { $project: { donationId: 1, charityId: 1, updatedAt: 1 } },
    { $limit: BATCH },
  ]);

  let completedDonations = 0;
  for (const row of deliveredRows) {
    const result = await DonationModel.updateOne(
      {
        _id: row.donationId,
        status: DonationStatusEnum.Reserved,
        acceptedBy: row.charityId,
      },
      {
        $set: {
          status: DonationStatusEnum.Completed,
          completedAt: row.updatedAt,
        },
      },
    );
    completedDonations += result.modifiedCount;
  }

  // 2) تبرع Reserved من غير أي طلب شغال للجمعية المحجوز ليها: لازم يرجع متاح.
  // Delivered محسوبة كطلب شغال هنا عشان الخطوة 1 هي المسؤولة عنها.
  const orphanRows = await DonationModel.aggregate<{
    _id: Types.ObjectId;
    acceptedBy: Types.ObjectId;
  }>([
    {
      $match: {
        status: DonationStatusEnum.Reserved,
        acceptedBy: { $exists: true },
        updatedAt: { $lt: cutoff },
      },
    },
    {
      $lookup: {
        from: requestsCollection,
        let: { donationId: "$_id", charityId: "$acceptedBy" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$donationId", "$$donationId"] },
                  { $eq: ["$charityId", "$$charityId"] },
                  {
                    $in: [
                      "$status",
                      [
                        RequestStatusEnum.Pending,
                        RequestStatusEnum.Accepted,
                        RequestStatusEnum.PickedUp,
                        RequestStatusEnum.Delivered,
                      ],
                    ],
                  },
                ],
              },
            },
          },
          { $limit: 1 },
        ],
        as: "active",
      },
    },
    { $match: { active: { $size: 0 } } },
    { $project: { _id: 1, acceptedBy: 1 } },
    { $limit: BATCH },
  ]);

  let releasedDonations = 0;
  for (const row of orphanRows) {
    const result = await DonationModel.updateOne(
      {
        _id: row._id,
        status: DonationStatusEnum.Reserved,
        acceptedBy: row.acceptedBy,
      },
      {
        $set: { status: DonationStatusEnum.Available },
        $unset: { acceptedBy: true },
      },
    );
    releasedDonations += result.modifiedCount;
  }

  // 3) تبرع Completed بس الطلب لسه PickedUp: التسليم ماكملش، التبرع يرجع Reserved
  const earlyRows = await DonationModel.aggregate<{
    _id: Types.ObjectId;
    acceptedBy: Types.ObjectId;
  }>([
    {
      $match: {
        status: DonationStatusEnum.Completed,
        acceptedBy: { $exists: true },
        updatedAt: { $lt: cutoff },
      },
    },
    {
      $lookup: {
        from: requestsCollection,
        let: { donationId: "$_id", charityId: "$acceptedBy" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$donationId", "$$donationId"] },
                  { $eq: ["$charityId", "$$charityId"] },
                  { $eq: ["$status", RequestStatusEnum.PickedUp] },
                ],
              },
            },
          },
          { $limit: 1 },
        ],
        as: "pickedUp",
      },
    },
    { $match: { "pickedUp.0": { $exists: true } } },
    { $project: { _id: 1, acceptedBy: 1 } },
    { $limit: BATCH },
  ]);

  let reopenedDonations = 0;
  for (const row of earlyRows) {
    const result = await DonationModel.updateOne(
      {
        _id: row._id,
        status: DonationStatusEnum.Completed,
        acceptedBy: row.acceptedBy,
      },
      {
        $set: { status: DonationStatusEnum.Reserved },
        $unset: { completedAt: true },
      },
    );
    reopenedDonations += result.modifiedCount;
  }

  return { completedDonations, releasedDonations, reopenedDonations };
};
