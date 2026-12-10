import { Types } from "mongoose";
import { DonationModel } from "../../DB/Models/donation.model";
import { UserModel } from "../../DB/Models/user.model";
import { RoleEnum, VerificationStatusEnum } from "../enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../enums/donation.enum";

export interface INearPoint {
  lat: number;
  lng: number;
}

export interface IDonationCandidate {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  category: FoodCategoryEnum;
  quantityKg: number;
  pickupAddress: string;
  location: { lat: number; lng: number };
  preparedAt: Date;
  storageType: StorageTypeEnum;
  availableFrom: Date;
  expiresAt: Date;
  status: DonationStatusEnum;
  // صاحب التبرع، عشان سجل الالتزام بتاعه يدخل في الترتيب
  createdBy: Types.ObjectId;
  geoDistanceMeters?: number;
}

export interface ICharityCandidate {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  organizationName?: string;
  address?: string;
  location?: { lat: number; lng: number };
  capacityKg?: number;
  acceptedCategories?: FoodCategoryEnum[];
  geoDistanceMeters?: number;
}

const hasPoint = (point: INearPoint | undefined): point is INearPoint =>
  point !== undefined &&
  Number.isFinite(point.lat) &&
  Number.isFinite(point.lng);

const DEFAULT_RADIUS_KM = 15;
const MAX_RADIUS_KM = 200;

// قايمة التبرعات المرشحة للجمعية.
// بنبدأ بنطاق صغير، ولو النتائج أقل من الحد الأدنى بنوسّع النطاق تدريجيًا
// بدل ما نقص على رقم ثابت. الحساب النهائي للدرجة بيفضل Haversine.
export const findDonationCandidates = async ({
  near,
  radiusKm = DEFAULT_RADIUS_KM,
  limit = 100,
  minCandidates = 10,
}: {
  near?: INearPoint | undefined;
  radiusKm?: number;
  limit?: number;
  minCandidates?: number;
}): Promise<IDonationCandidate[]> => {
  const now = new Date();

  // نفس شروط الأهلية الزمنية: لسه ماتاحش أو انتهى مايظهرش للجمعية
  const query = {
    status: DonationStatusEnum.Available,
    freezedAt: { $exists: false },
    availableFrom: { $lte: now },
    expiresAt: { $gt: now },
  };

  if (!hasPoint(near)) {
    const rows = await DonationModel.find(query)
      .sort({ expiresAt: 1 })
      .limit(limit)
      .lean();

    return rows as unknown as IDonationCandidate[];
  }

  const geoQuery = async (maxDistanceKm: number) =>
    (await DonationModel.aggregate([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [near.lng, near.lat] },
          distanceField: "geoDistanceMeters",
          spherical: true,
          query,
          maxDistance: maxDistanceKm * 1000,
        },
      },
      { $limit: limit },
      {
        $project: {
          title: 1,
          description: 1,
          category: 1,
          quantityKg: 1,
          pickupAddress: 1,
          location: 1,
          preparedAt: 1,
          storageType: 1,
          availableFrom: 1,
          expiresAt: 1,
          status: 1,
          createdBy: 1,
          geoDistanceMeters: 1,
        },
      },
    ])) as unknown as IDonationCandidate[];

  let radius = radiusKm;
  let rows = await geoQuery(radius);

  while (rows.length < minCandidates && radius < MAX_RADIUS_KM) {
    radius = Math.min(radius * 3, MAX_RADIUS_KM);
    rows = await geoQuery(radius);
  }

  return rows;
};

// الجمعيات المرشحة لتبرع: مفلترة بالنوع المقبول ومحدودة برقم،
// والترتيب من الأقرب لو موقع التبرع معروف
export const findCharityCandidates = async ({
  near,
  category,
  excludeCategory,
  limit = 100,
}: {
  near?: INearPoint | undefined;
  category?: FoodCategoryEnum;
  excludeCategory?: FoodCategoryEnum;
  limit?: number;
}): Promise<ICharityCandidate[]> => {
  const query = {
    role: RoleEnum.Charity,
    blockedAt: { $exists: false },
    verificationStatus: VerificationStatusEnum.Approved,
    ...(category ? { acceptedCategories: category } : {}),
    ...(excludeCategory
      ? { acceptedCategories: { $ne: excludeCategory } }
      : {}),
  };

  const fields =
    "firstName lastName organizationName location capacityKg acceptedCategories address";

  if (!hasPoint(near)) {
    const rows = await UserModel.find(query).select(fields).limit(limit).lean();
    return rows as unknown as ICharityCandidate[];
  }

  const rows = (await UserModel.aggregate([
    {
      $geoNear: {
        near: { type: "Point", coordinates: [near.lng, near.lat] },
        distanceField: "geoDistanceMeters",
        spherical: true,
        query,
      },
    },
    { $limit: limit },
    {
      $project: {
        firstName: 1,
        lastName: 1,
        organizationName: 1,
        location: 1,
        capacityKg: 1,
        acceptedCategories: 1,
        address: 1,
        geoDistanceMeters: 1,
      },
    },
  ])) as unknown as ICharityCandidate[];

  // حسابات قديمة من غير geo: منرجعش فاضي، بنكمل بالاستعلام العادي
  if (rows.length === 0) {
    const fallback = await UserModel.find(query)
      .select(fields)
      .limit(limit)
      .lean();
    return fallback as unknown as ICharityCandidate[];
  }

  return rows;
};
