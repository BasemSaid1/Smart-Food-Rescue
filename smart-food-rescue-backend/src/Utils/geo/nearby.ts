import { Types } from "mongoose";
import { DonationModel } from "../../DB/Models/donation.model";
import { DonationStatusEnum } from "../enums/donation.enum";
import { FoodCategoryEnum, StorageTypeEnum } from "../enums/donation.enum";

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
  geoDistanceMeters?: number;
}

// قايمة التبرعات المرشحة للجمعية.
// لو الجمعية عندها موقع بنستخدم $geoNear (فهرس 2dsphere) عشان نجيب الأقرب،
// وبنحتفظ بالمسافة بالمتر للعرض. الحساب النهائي للدرجة بيفضل Haversine.
export const findDonationCandidates = async ({
  near,
  limit = 50,
}: {
  near?: INearPoint | undefined;
  limit?: number;
}): Promise<IDonationCandidate[]> => {
  const now = new Date();

  // نفس شروط الأهلية الزمنية: لسه ماتاحش أو انتهى مايظهرش للجمعية
  const query = {
    status: DonationStatusEnum.Available,
    freezedAt: { $exists: false },
    availableFrom: { $lte: now },
    expiresAt: { $gt: now },
  };

  const hasPoint =
    near !== undefined &&
    Number.isFinite(near.lat) &&
    Number.isFinite(near.lng);

  if (!hasPoint || near === undefined) {
    const rows = await DonationModel.find(query)
      .sort({ expiresAt: 1 })
      .limit(limit)
      .lean();

    return rows as unknown as IDonationCandidate[];
  }

  const rows = await DonationModel.aggregate([
    {
      $geoNear: {
        near: { type: "Point", coordinates: [near.lng, near.lat] },
        distanceField: "geoDistanceMeters",
        spherical: true,
        query,
      },
    },
    { $limit: limit },
  ]);

  return rows as unknown as IDonationCandidate[];
};
