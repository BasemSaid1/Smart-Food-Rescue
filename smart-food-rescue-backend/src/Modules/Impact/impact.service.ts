import { Request, Response } from "express";
import { DonationModel } from "../../DB/Models/donation.model";
import { RequestModel } from "../../DB/Models/request.model";
import { UserModel } from "../../DB/Models/user.model";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
} from "../../Utils/enums/donation.enum";
import { RoleEnum } from "../../Utils/enums/user.enum";
import { toMeals } from "../../Utils/constants/impact";

const MONTHS_BACK = 6;
const TOP_CHARITIES = 5;

interface ITotalsRow {
  kg: number;
  donations: number;
  donors: Types.ObjectId[];
  charities: Types.ObjectId[];
}

interface IMonthlyRow {
  _id: { year: number; month: number };
  kg: number;
  donations: number;
}

interface ICategoryRow {
  _id: string;
  kg: number;
  donations: number;
}

interface ITopCharityRow {
  _id: Types.ObjectId;
  kg: number;
  deliveries: number;
}

interface IRatingRow {
  _id: null;
  average: number;
  count: number;
}

import { Types } from "mongoose";

const monthKey = (year: number, month: number): string =>
  `${year}-${String(month).padStart(2, "0")}`;

// آخر 6 شهور بالترتيب من الأقدم للأحدث، حتى لو مفيش تبرعات في شهر منهم
const monthBuckets = (now: Date): Array<{ key: string; year: number; month: number }> => {
  const buckets: Array<{ key: string; year: number; month: number }> = [];

  for (let index = MONTHS_BACK - 1; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    buckets.push({
      key: monthKey(date.getFullYear(), date.getMonth() + 1),
      year: date.getFullYear(),
      month: date.getMonth() + 1,
    });
  }

  return buckets;
};

class ImpactService {
  constructor() {}

  // أرقام التأثير كلها من الداتابيز: تبرعات اتسلّمت فعلًا (Completed)
  summary = async (req: Request, res: Response): Promise<Response> => {
    const now = new Date();
    const buckets = monthBuckets(now);
    const windowStart = new Date(buckets[0]!.year, buckets[0]!.month - 1, 1);

    const completedMatch = {
      status: DonationStatusEnum.Completed,
      completedAt: { $exists: true },
    };

    const [totalsRows, monthlyRows, categoryRows, topRows, ratingRows, delivered, charitiesTotal] =
      await Promise.all([
        DonationModel.aggregate<ITotalsRow>([
          { $match: completedMatch },
          {
            $group: {
              _id: null,
              kg: { $sum: "$quantityKg" },
              donations: { $sum: 1 },
              donors: { $addToSet: "$createdBy" },
              charities: { $addToSet: "$acceptedBy" },
            },
          },
        ]),
        DonationModel.aggregate<IMonthlyRow>([
          { $match: { ...completedMatch, completedAt: { $gte: windowStart } } },
          {
            $group: {
              _id: {
                year: { $year: "$completedAt" },
                month: { $month: "$completedAt" },
              },
              kg: { $sum: "$quantityKg" },
              donations: { $sum: 1 },
            },
          },
        ]),
        DonationModel.aggregate<ICategoryRow>([
          { $match: completedMatch },
          {
            $group: {
              _id: "$category",
              kg: { $sum: "$quantityKg" },
              donations: { $sum: 1 },
            },
          },
          { $sort: { kg: -1 } },
        ]),
        DonationModel.aggregate<ITopCharityRow>([
          { $match: { ...completedMatch, acceptedBy: { $exists: true } } },
          {
            $group: {
              _id: "$acceptedBy",
              kg: { $sum: "$quantityKg" },
              deliveries: { $sum: 1 },
            },
          },
          { $sort: { kg: -1 } },
          { $limit: TOP_CHARITIES },
        ]),
        RequestModel.aggregate<IRatingRow>([
          { $match: { "rating.stars": { $gte: 1 } } },
          {
            $group: {
              _id: null,
              average: { $avg: "$rating.stars" },
              count: { $sum: 1 },
            },
          },
        ]),
        RequestModel.countDocuments({ status: RequestStatusEnum.Delivered }),
        UserModel.countDocuments({
          role: RoleEnum.Charity,
          blockedAt: { $exists: false },
        }),
      ]);

    const totals = totalsRows[0];

    const monthlyMap = new Map(
      monthlyRows.map((row) => [
        monthKey(row._id.year, row._id.month),
        { kg: Math.round(row.kg * 10) / 10, donations: row.donations },
      ]),
    );

    const monthly = buckets.map((bucket) => {
      const found = monthlyMap.get(bucket.key);
      const kg = found?.kg ?? 0;

      return {
        month: bucket.key,
        kg,
        meals: toMeals(kg),
        donations: found?.donations ?? 0,
      };
    });

    const charityIds = (totals?.charities ?? []).filter(Boolean);
    const charityDocs = await UserModel.find({ _id: { $in: charityIds } })
      .select("firstName lastName organizationName")
      .lean();

    const nameById = new Map(
      charityDocs.map((charity) => [
        charity._id.toString(),
        charity.organizationName ??
          `${charity.firstName} ${charity.lastName}`.trim(),
      ]),
    );

    const kgRescued = Math.round((totals?.kg ?? 0) * 10) / 10;
    const rating = ratingRows[0];

    return res.status(200).json({
      status: "success",
      message: "Impact Retrieved Successfully",
      data: {
        totals: {
          kgRescued,
          mealsRescued: toMeals(kgRescued),
          donationsCompleted: totals?.donations ?? 0,
          charitiesServed: charityDocs.length,
          charitiesRegistered: charitiesTotal,
          donorsActive: (totals?.donors ?? []).filter(Boolean).length,
          deliveries: delivered,
          averageRating:
            rating && rating.count > 0
              ? Math.round(rating.average * 10) / 10
              : null,
          ratingsCount: rating?.count ?? 0,
        },
        monthly,
        categories: categoryRows.map((row) => ({
          category: row._id as FoodCategoryEnum,
          kg: Math.round(row.kg * 10) / 10,
          meals: toMeals(row.kg),
          donations: row.donations,
        })),
        topCharities: topRows.map((row) => ({
          id: row._id.toString(),
          name: nameById.get(row._id.toString()) ?? "Charity",
          kg: Math.round(row.kg * 10) / 10,
          deliveries: row.deliveries,
        })),
        generatedAt: new Date().toISOString(),
      },
    });
  };
}

export default new ImpactService();
