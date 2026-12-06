import {
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../enums/donation.enum";
import { SAFE_WINDOW_HOURS, hoursBetween } from "../constants/safety";

// نفس الشكل البسيط المستخدم في rules.ts عشان الملف يفضل قابل للاختبار
// من غير ما نشد الموديلات (unit tests + evaluation script).
export interface IEligibilityDonation {
  category: FoodCategoryEnum;
  preparedAt: Date;
  storageType: StorageTypeEnum;
  expiresAt: Date;
}

export interface IEligibilityCharity {
  acceptedCategories?: FoodCategoryEnum[];
}

export interface IEligibilityChecks {
  notExpired: boolean;
  safeWindow: boolean;
  categoryAccepted: boolean;
}

export interface IEligibilityResult {
  eligible: boolean;
  reasons: string[];
  checks: IEligibilityChecks;
  windowHours: number;
  safeHours: number;
}

// فلتر صارم قبل الترتيب: منتهي، أو نافذة أطول من الحد الآمن لطريقة التخزين،
// أو نوع طعام الجمعية مش بتقبله.
export const evaluateEligibility = ({
  donation,
  charity,
  now = new Date(),
}: {
  donation: IEligibilityDonation;
  charity: IEligibilityCharity;
  now?: Date;
}): IEligibilityResult => {
  const safeHours = SAFE_WINDOW_HOURS[donation.storageType] ?? 4;

  // تبرعات قديمة اتزرعت قبل ما نضيف preparedAt: بنتعامل معاها كأن نافذتها صفر
  // بدل ما نكسر الطلب
  const preparedAt =
    donation.preparedAt instanceof Date &&
    !Number.isNaN(donation.preparedAt.getTime())
      ? donation.preparedAt
      : donation.expiresAt;

  const windowHours = hoursBetween(preparedAt, donation.expiresAt);

  const notExpired = donation.expiresAt.getTime() > now.getTime();
  const safeWindow = windowHours <= safeHours;

  const accepted = charity.acceptedCategories ?? [];
  const categoryAccepted =
    accepted.length === 0 || accepted.includes(donation.category);

  const reasons: string[] = [];
  if (!notExpired) reasons.push("donation has expired");
  if (!safeWindow)
    reasons.push(
      `pickup window is ${windowHours}h, over the ${safeHours}h estimate for ${donation.storageType} storage`,
    );
  if (!categoryAccepted)
    reasons.push(`charity does not accept ${donation.category} food`);

  return {
    eligible: reasons.length === 0,
    reasons,
    checks: { notExpired, safeWindow, categoryAccepted },
    windowHours,
    safeHours,
  };
};
