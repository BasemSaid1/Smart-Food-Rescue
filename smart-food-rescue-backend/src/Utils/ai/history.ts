import { Types } from "mongoose";
import { RequestModel } from "../../DB/Models/request.model";
import { DonationModel } from "../../DB/Models/donation.model";
import { RequestStatusEnum } from "../enums/donation.enum";
import { RoleEnum } from "../enums/user.enum";

// سجل الالتزام: التسليمات اللي اتعملت، الإلغاءات، وتقييم المتبرعين
export interface IHistoryStats {
  delivered: number;
  cancelled: number;
  avgRating: number | null;
  ratedCount: number;
}

export const emptyHistory = (): IHistoryStats => ({
  delivered: 0,
  cancelled: 0,
  avgRating: null,
  ratedCount: 0,
});

interface IHistoryRow {
  _id: Types.ObjectId;
  delivered: number;
  cancelled: number;
  ratingSum: number;
  ratedCount: number;
}

const loadHistory = async ({
  field,
  cancelledRole,
  ids,
}: {
  field: "charityId" | "donorId";
  cancelledRole: RoleEnum;
  ids: Types.ObjectId[];
}): Promise<Map<string, IHistoryStats>> => {
  const map = new Map<string, IHistoryStats>();
  if (ids.length === 0) return map;

  const rows = await RequestModel.aggregate<IHistoryRow>([
    { $match: { [field]: { $in: ids } } },
    {
      $group: {
        _id: `$${field}`,
        delivered: {
          $sum: {
            $cond: [{ $eq: ["$status", RequestStatusEnum.Delivered] }, 1, 0],
          },
        },
        cancelled: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", RequestStatusEnum.Cancelled] },
                  { $eq: ["$cancelledByRole", cancelledRole] },
                ],
              },
              1,
              0,
            ],
          },
        },
        ratingSum: {
          $sum: {
            $cond: [
              { $eq: [{ $type: "$rating.stars" }, "number"] },
              "$rating.stars",
              0,
            ],
          },
        },
        ratedCount: {
          $sum: {
            $cond: [{ $eq: [{ $type: "$rating.stars" }, "number"] }, 1, 0],
          },
        },
      },
    },
  ]);

  for (const row of rows) {
    map.set(row._id.toString(), {
      delivered: row.delivered,
      cancelled: row.cancelled,
      avgRating:
        row.ratedCount === 0
          ? null
          : Math.round((row.ratingSum / row.ratedCount) * 10) / 10,
      ratedCount: row.ratedCount,
    });
  }

  return map;
};

export const charityHistory = async (
  ids: Types.ObjectId[],
): Promise<Map<string, IHistoryStats>> =>
  loadHistory({ field: "charityId", cancelledRole: RoleEnum.Charity, ids });

export const donorHistory = async (
  ids: Types.ObjectId[],
): Promise<Map<string, IHistoryStats>> =>
  loadHistory({ field: "donorId", cancelledRole: RoleEnum.Donor, ids });

// الكيلو اللي الجمعية استلمته في آخر 7 أيام، بيتخصم من احتياجها الأسبوعي
export const weeklyDeliveredKg = async (
  ids: Types.ObjectId[],
  now: Date = new Date(),
): Promise<Map<string, number>> => {
  const map = new Map<string, number>();
  if (ids.length === 0) return map;

  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const rows = await RequestModel.aggregate<{ _id: Types.ObjectId; kg: number }>([
    {
      $match: {
        charityId: { $in: ids },
        status: RequestStatusEnum.Delivered,
        updatedAt: { $gte: since },
      },
    },
    {
      $lookup: {
        from: DonationModel.collection.name,
        localField: "donationId",
        foreignField: "_id",
        as: "donation",
      },
    },
    { $unwind: "$donation" },
    { $group: { _id: "$charityId", kg: { $sum: "$donation.quantityKg" } } },
  ]);

  for (const row of rows) map.set(row._id.toString(), row.kg);

  return map;
};

export interface IReliabilityResult {
  score: number;
  reasons: string[];
}

// درجة الالتزام من التقييمات ونسبة التسليم مقابل الإلغاء.
// مفيش سجل = درجة محايدة، مش صفر، عشان الحساب الجديد مايتظلمش.
export const reliabilityScore = ({
  stats,
  max,
  side,
}: {
  stats?: IHistoryStats;
  max: number;
  side: "charity" | "donor";
}): IReliabilityResult => {
  const history = stats ?? emptyHistory();
  const total = history.delivered + history.cancelled;

  if (total === 0) {
    return {
      score: Math.round(max * 0.4 * 10) / 10,
      reasons: ["no delivery history yet, so a neutral score is used"],
    };
  }

  const ratingPart =
    history.avgRating === null
      ? max * 0.4
      : (history.avgRating / 5) * (max * 0.6);

  const completionPart = (max * 0.4) * (history.delivered / total);

  const reasons: string[] = [];

  if (history.avgRating !== null) {
    reasons.push(
      `rated ${history.avgRating}/5 by donors over ${history.ratedCount} deliveries`,
    );
  } else {
    reasons.push("no ratings yet, so the rating part is neutral");
  }

  reasons.push(
    side === "charity"
      ? `${history.delivered} delivered, ${history.cancelled} cancelled by the charity`
      : `${history.delivered} deliveries as a donor, ${history.cancelled} cancelled by the donor`,
  );

  return {
    score: Math.min(max, Math.round((ratingPart + completionPart) * 10) / 10),
    reasons,
  };
};
