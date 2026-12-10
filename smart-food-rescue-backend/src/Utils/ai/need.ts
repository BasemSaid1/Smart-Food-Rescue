import { FoodCategoryEnum } from "../enums/donation.enum";

// بروفايل احتياج الجمعية زي ما هو مخزن في الداتابيز
export interface INeedProfile {
  foodTypes?: FoodCategoryEnum[];
  targetKgPerWeek?: number;
  areas?: string[];
  dailyCapacityKg?: number;
  isActive?: boolean;
}

export interface INeedResult {
  score: number;
  reasons: string[];
  hasProfile: boolean;
}

const round = (value: number): number => Math.round(value * 10) / 10;

const normalise = (value: string): string => value.trim().toLowerCase();

// احتياج الجمعية: نوع الطعام + الكمية اللي لسه محتاجاها الأسبوع ده + المنطقة.
// الدرجة كلها من WEIGHTS.need اللي بتتمرر من rules.ts عشان الأوزان تفضل في مكان واحد.
export const needScore = ({
  need,
  weeklyDeliveredKg = 0,
  category,
  quantityKg,
  pickupAddress,
  max,
}: {
  need?: INeedProfile | null | undefined;
  weeklyDeliveredKg?: number;
  category: FoodCategoryEnum;
  quantityKg: number;
  pickupAddress?: string;
  max: number;
}): INeedResult => {
  if (!need || need.isActive === false) {
    return { score: 0, reasons: [], hasProfile: false };
  }

  const typeMax = Math.round(max * 0.4);
  const quantityMax = Math.round(max * 0.33);
  const areaMax = Math.max(0, max - typeMax - quantityMax);

  const reasons: string[] = [];
  let score = 0;

  const foodTypes = need.foodTypes ?? [];

  if (foodTypes.length === 0) {
    score += round(typeMax / 2);
    reasons.push("no food types set on your need profile");
  } else if (foodTypes.includes(category)) {
    score += typeMax;
    reasons.push(`your need profile asks for ${category} food`);
  } else {
    reasons.push(`your need profile does not ask for ${category} food`);
  }

  const target = need.targetKgPerWeek ?? 0;

  if (target <= 0) {
    score += round(quantityMax / 2);
    reasons.push("no weekly target set on your need profile");
  } else {
    const remaining = Math.max(0, target - weeklyDeliveredKg);

    if (remaining <= 0) {
      reasons.push("your weekly target is already covered");
    } else {
      score += round(quantityMax * Math.min(1, remaining / Math.max(0.1, quantityKg)));
      reasons.push(
        `${round(remaining)} kg still open of your ${target} kg weekly target`,
      );
    }
  }

  const areas = (need.areas ?? []).filter((area) => area.trim().length > 0);

  if (areas.length === 0) {
    score += round(areaMax / 2);
    reasons.push("no service areas set on your need profile");
  } else if (pickupAddress) {
    const address = normalise(pickupAddress);
    const matched = areas.find((area) => address.includes(normalise(area)));

    if (matched) {
      score += areaMax;
      reasons.push(`pickup address is in ${matched}, one of your areas`);
    } else {
      reasons.push("pickup address is outside your service areas");
    }
  } else {
    reasons.push("pickup address is unknown, so the area was not scored");
  }

  return {
    score: Math.min(max, round(score)),
    reasons,
    hasProfile: true,
  };
};
