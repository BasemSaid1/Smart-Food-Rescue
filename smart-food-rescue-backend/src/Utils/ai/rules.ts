import { distanceInKm } from "../geo/distance";
import { FoodCategoryEnum, StorageTypeEnum } from "../enums/donation.enum";
import { evaluateEligibility, IEligibilityChecks } from "./eligibility";
import { INeedProfile, needScore } from "./need";
import { IHistoryStats, reliabilityScore } from "./history";

export interface IScoreBreakdown {
  distance: number;
  need: number;
  capacity: number;
  urgency: number;
  category: number;
  reliability: number;
}

export interface IRankedItem {
  id: string;
  name: string;
  distanceKm: number;
  score: number;
  // سطر قصير للعرض السريع
  reason: string;
  // أسباب مقروءة، كل عامل في سطر
  reasons: string[];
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
  pickupAddress?: string;
}

export interface ICharityFactors {
  acceptedCategories?: FoodCategoryEnum[];
  capacityKg?: number;
  location?: IPoint;
  // بروفايل الاحتياج وسجل الالتزام (اختياريين: من غيرهم الدرجة بتتوزع على باقي العوامل)
  need?: INeedProfile | null;
  weeklyDeliveredKg?: number;
  stats?: IHistoryStats;
}

// أوزان النتيجة النهائية (مجموعها 100)
export const WEIGHTS = {
  distance: 30,
  need: 15,
  capacity: 15,
  urgency: 10,
  category: 15,
  reliability: 15,
} as const;

const round = (value: number): number => Math.round(value * 10) / 10;

const urgencyScore = (hoursLeft: number): number => {
  if (hoursLeft <= 6) return WEIGHTS.urgency;
  if (hoursLeft <= 24) return 7;
  if (hoursLeft <= 72) return 4;
  return 2;
};

const urgencyReason = (hoursLeft: number): string => {
  if (hoursLeft <= 6) return "expires within 6 hours, so it needs a fast pickup";
  if (hoursLeft <= 24) return "expires within a day";
  if (hoursLeft <= 72) return "expires within three days";
  return "still has a few days before it expires";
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

  if (accepted.length === 0) return 9;

  return accepted.includes(category) ? WEIGHTS.category : 0;
};

// المسافة بتقرب من الصفر عند 18 كم، زي ما كانت في النسخة القديمة
const distanceScore = (distanceKm: number): number =>
  round(Math.max(0, WEIGHTS.distance * (1 - distanceKm / 18)));

const hasPoint = (point?: IPoint): point is IPoint =>
  point !== undefined &&
  Number.isFinite(point.lat) &&
  Number.isFinite(point.lng);

const compactReason = (reasons: string[]): string =>
  reasons.slice(0, 2).join(" · ");

// ترتيب الجمعيات لتبرع معين:
// فلتر الأهلية الأول، بعدين درجة التوافق من 6 عوامل:
// مسافة + احتياج الجمعية + سعة الاستيعاب + استعجال الطعام + نوع الطعام + سجل الالتزام.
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

    const need = needScore({
      need: charity.need,
      ...(charity.weeklyDeliveredKg !== undefined && {
        weeklyDeliveredKg: charity.weeklyDeliveredKg,
      }),
      category: donation.category,
      quantityKg: donation.quantityKg,
      ...(donation.pickupAddress && { pickupAddress: donation.pickupAddress }),
      max: WEIGHTS.need,
    });

    const reliability = reliabilityScore({
      ...(charity.stats && { stats: charity.stats }),
      max: WEIGHTS.reliability,
      side: "charity",
    });

    const capacity = capacityScore({
      ...(charity.capacityKg !== undefined && {
        capacityKg: charity.capacityKg,
      }),
      quantityKg: donation.quantityKg,
    });

    const category = categoryScore({
      ...(charity.acceptedCategories && {
        acceptedCategories: charity.acceptedCategories,
      }),
      category: donation.category,
    });

    const breakdown: IScoreBreakdown = {
      distance: distanceScore(distanceKm),
      need: need.score,
      capacity,
      urgency,
      category,
      reliability: reliability.score,
    };

    const score = Math.min(
      100,
      round(
        breakdown.distance +
          breakdown.need +
          breakdown.capacity +
          breakdown.urgency +
          breakdown.category +
          breakdown.reliability,
      ),
    );

    const reasons = [
      `${distanceKm} km from the pickup point`,
      ...need.reasons,
      capacity === WEIGHTS.capacity
        ? "capacity covers the donation"
        : capacityKgOf(charity) === undefined
          ? "capacity is not set, so this part is neutral"
          : "capacity may be tight for this quantity",
      urgencyReason(hoursLeft),
      category === WEIGHTS.category
        ? `accepts ${donation.category} food`
        : category === 0
          ? `does not accept ${donation.category} food`
          : "no accepted food types set, so any type counts",
      ...reliability.reasons,
    ];

    ranked.push({
      id: charity._id.toString(),
      name,
      distanceKm,
      score,
      reason: compactReason(reasons),
      reasons,
      breakdown,
      eligibility: eligibility.checks,
    });
  }

  ranked.sort((a, b) => b.score - a.score);

  return { ranked, rejected };
};

const capacityKgOf = (charity: ICharityFactors): number | undefined =>
  charity.capacityKg !== undefined && charity.capacityKg > 0
    ? charity.capacityKg
    : undefined;

// ترتيب التبرعات المتاحة لجمعية معينة بنفس منطق الأهلية والدرجات.
// هنا سجل الالتزام بيبقى للمتبرع، عشان الجمعية تعرف تتعامل مع مين.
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
      donorStats?: IHistoryStats;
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

    const need = needScore({
      need: charity.need,
      ...(charity.weeklyDeliveredKg !== undefined && {
        weeklyDeliveredKg: charity.weeklyDeliveredKg,
      }),
      category: donation.category,
      quantityKg: donation.quantityKg,
      ...(donation.pickupAddress && { pickupAddress: donation.pickupAddress }),
      max: WEIGHTS.need,
    });

    const reliability = reliabilityScore({
      ...(donation.donorStats && { stats: donation.donorStats }),
      max: WEIGHTS.reliability,
      side: "donor",
    });

    const capacity = capacityScore({
      ...(charity.capacityKg !== undefined && {
        capacityKg: charity.capacityKg,
      }),
      quantityKg: donation.quantityKg,
    });

    const category = categoryScore({
      ...(charity.acceptedCategories && {
        acceptedCategories: charity.acceptedCategories,
      }),
      category: donation.category,
    });

    const breakdown: IScoreBreakdown = {
      distance: distanceScore(distanceKm),
      need: need.score,
      capacity,
      urgency: urgencyScore(hoursLeft),
      category,
      reliability: reliability.score,
    };

    const score = Math.min(
      100,
      round(
        breakdown.distance +
          breakdown.need +
          breakdown.capacity +
          breakdown.urgency +
          breakdown.category +
          breakdown.reliability,
      ),
    );

    const reasons = [
      `${distanceKm} km from your charity`,
      ...need.reasons,
      capacity === WEIGHTS.capacity
        ? "fits your capacity"
        : "check your capacity for this quantity",
      urgencyReason(hoursLeft),
      ...reliability.reasons,
    ];

    ranked.push({
      id: donation._id.toString(),
      name: donation.title,
      distanceKm,
      score,
      reason: compactReason(reasons),
      reasons,
      breakdown,
      eligibility: eligibility.checks,
    });
  }

  ranked.sort((a, b) => b.score - a.score);

  return { ranked, rejected };
};
