import { distanceInKm } from "../geo/distance";
import { FoodCategoryEnum, StorageTypeEnum } from "../enums/donation.enum";
import { evaluateEligibility, IEligibilityChecks } from "./eligibility";

export interface IScoreBreakdown {
  distance: number;
  capacity: number;
  urgency: number;
  category: number;
}

export interface IRankedItem {
  id: string;
  name: string;
  distanceKm: number;
  score: number;
  reason: string;
  breakdown: IScoreBreakdown;
  eligibility: IEligibilityChecks;
}

export interface IRejectedItem {
  id: string;
  name: string;
  distanceKm: number;
  reasons: string[];
}

export interface IRankingResult {
  ranked: IRankedItem[];
  rejected: IRejectedItem[];
}

interface IPoint {
  lat: number;
  lng: number;
}

export interface IDonationFactors {
  category: FoodCategoryEnum;
  quantityKg: number;
  preparedAt: Date;
  storageType: StorageTypeEnum;
  availableFrom: Date;
  expiresAt: Date;
  location: IPoint;
}

export interface ICharityFactors {
  acceptedCategories?: FoodCategoryEnum[];
  capacityKg?: number;
  location?: IPoint;
}

// أوزان النتيجة النهائية (مجموعها 100)
export const WEIGHTS = {
  distance: 45,
  capacity: 20,
  urgency: 15,
  category: 20,
} as const;

const round = (value: number): number => Math.round(value * 10) / 10;

const urgencyScore = (hoursLeft: number): number => {
  if (hoursLeft <= 6) return WEIGHTS.urgency;
  if (hoursLeft <= 24) return 11;
  if (hoursLeft <= 72) return 6;
  return 2;
};

// السعة عامل ترتيب فقط، وليست شرطًا لرفض الجمعية
const capacityScore = ({
  capacityKg,
  quantityKg,
}: {
  capacityKg?: number;
  quantityKg: number;
}): number => {
  if (capacityKg === undefined || capacityKg <= 0) return 10;

  if (capacityKg >= quantityKg) return WEIGHTS.capacity;

  return round(WEIGHTS.capacity * (capacityKg / quantityKg));
};

const categoryScore = ({
  acceptedCategories,
  category,
}: {
  acceptedCategories?: FoodCategoryEnum[];
  category: FoodCategoryEnum;
}): number => {
  const accepted = acceptedCategories ?? [];

  if (accepted.length === 0) return 12;

  return accepted.includes(category) ? WEIGHTS.category : 0;
};

const distanceScore = (distanceKm: number): number =>
  round(Math.max(0, WEIGHTS.distance - distanceKm * 2.5));

const hasPoint = (point?: IPoint): point is IPoint =>
  point !== undefined &&
  Number.isFinite(point.lat) &&
  Number.isFinite(point.lng);

// ترتيب الجمعيات لتبرع معين:
// فلتر الأهلية الأول، بعدين درجة التوافق
// (مسافة + سعة + قرب انتهاء الصلاحية + نوع الطعام).
export const rankCharities = ({
  donation,
  charities,
  now = new Date(),
}: {
  donation: IDonationFactors;
  charities: Array<
    ICharityFactors & {
      _id: { toString(): string };
      organizationName?: string;
      firstName: string;
      lastName: string;
    }
  >;
  now?: Date;
}): IRankingResult => {
  const hoursLeft = (donation.expiresAt.getTime() - now.getTime()) / 3.6e6;
  const urgency = urgencyScore(hoursLeft);

  const ranked: IRankedItem[] = [];
  const rejected: IRejectedItem[] = [];

  for (const charity of charities) {
    const name =
      charity.organizationName ??
      `${charity.firstName} ${charity.lastName}`.trim();

    if (!hasPoint(charity.location)) {
      rejected.push({
        id: charity._id.toString(),
        name,
        distanceKm: 0,
        reasons: ["charity has no location on their profile"],
      });

      continue;
    }

    const distanceKm = distanceInKm({
      from: donation.location,
      to: charity.location,
    });

    const eligibility = evaluateEligibility({
      donation,
      charity,
      now,
    });

    if (!eligibility.eligible) {
      rejected.push({
        id: charity._id.toString(),
        name,
        distanceKm,
        reasons: eligibility.reasons,
      });

      continue;
    }

    const breakdown: IScoreBreakdown = {
      distance: distanceScore(distanceKm),

      capacity: capacityScore({
        ...(charity.capacityKg !== undefined && {
          capacityKg: charity.capacityKg,
        }),
        quantityKg: donation.quantityKg,
      }),

      urgency,

      category: categoryScore({
        ...(charity.acceptedCategories && {
          acceptedCategories: charity.acceptedCategories,
        }),
        category: donation.category,
      }),
    };

    const score = Math.min(
      100,
      round(
        breakdown.distance +
          breakdown.capacity +
          breakdown.urgency +
          breakdown.category,
      ),
    );

    const reason =
      `${distanceKm} km away` +
      (breakdown.capacity === WEIGHTS.capacity
        ? ", capacity covers the donation"
        : ", capacity may be tight") +
      (breakdown.urgency === WEIGHTS.urgency
        ? ", expires within 6 hours"
        : "") +
      (breakdown.category === WEIGHTS.category ? ", category accepted" : "");

    ranked.push({
      id: charity._id.toString(),
      name,
      distanceKm,
      score,
      reason,
      breakdown,
      eligibility: eligibility.checks,
    });
  }

  ranked.sort((a, b) => b.score - a.score);

  return { ranked, rejected };
};

// ترتيب التبرعات المتاحة لجمعية معينة بنفس منطق الأهلية والدرجات.
export const rankDonations = ({
  charity,
  donations,
  now = new Date(),
}: {
  charity: ICharityFactors;
  donations: Array<
    IDonationFactors & {
      _id: { toString(): string };
      title: string;
    }
  >;
  now?: Date;
}): IRankingResult => {
  const ranked: IRankedItem[] = [];
  const rejected: IRejectedItem[] = [];

  if (!hasPoint(charity.location)) {
    return { ranked, rejected };
  }

  for (const donation of donations) {
    const hoursLeft = (donation.expiresAt.getTime() - now.getTime()) / 3.6e6;

    const distanceKm = distanceInKm({
      from: charity.location,
      to: donation.location,
    });

    const eligibility = evaluateEligibility({
      donation,
      charity,
      now,
    });

    if (!eligibility.eligible) {
      rejected.push({
        id: donation._id.toString(),
        name: donation.title,
        distanceKm,
        reasons: eligibility.reasons,
      });

      continue;
    }

    const breakdown: IScoreBreakdown = {
      distance: distanceScore(distanceKm),

      capacity: capacityScore({
        ...(charity.capacityKg !== undefined && {
          capacityKg: charity.capacityKg,
        }),
        quantityKg: donation.quantityKg,
      }),

      urgency: urgencyScore(hoursLeft),

      category: categoryScore({
        ...(charity.acceptedCategories && {
          acceptedCategories: charity.acceptedCategories,
        }),
        category: donation.category,
      }),
    };

    const score = Math.min(
      100,
      round(
        breakdown.distance +
          breakdown.capacity +
          breakdown.urgency +
          breakdown.category,
      ),
    );

    const reason =
      `${distanceKm} km away, ` +
      (hoursLeft <= 6
        ? "expires within 6 hours"
        : `${Math.max(1, Math.round(hoursLeft))} hours left`) +
      (breakdown.capacity === WEIGHTS.capacity
        ? ", fits your capacity"
        : ", check your capacity");

    ranked.push({
      id: donation._id.toString(),
      name: donation.title,
      distanceKm,
      score,
      reason,
      breakdown,
      eligibility: eligibility.checks,
    });
  }

  ranked.sort((a, b) => b.score - a.score);

  return { ranked, rejected };
};
