import { FoodCategoryEnum, StorageTypeEnum } from "../enums/donation.enum";
import { SAFE_WINDOW_HOURS, hoursBetween } from "../constants/safety";

export interface IEligibilityDonation {
  category: FoodCategoryEnum;
  quantityKg: number;
  preparedAt: Date;
  storageType: StorageTypeEnum;
  availableFrom: Date;
  expiresAt: Date;
}

export interface IEligibilityCharity {
  acceptedCategories?: FoodCategoryEnum[];
}

export interface IEligibilityChecks {
  validData: boolean;
  availableNow: boolean;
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

const isValidDate = (value: unknown): value is Date =>
  value instanceof Date && !Number.isNaN(value.getTime());

export const evaluateEligibility = ({
  donation,
  charity,
  now = new Date(),
}: {
  donation: IEligibilityDonation;
  charity: IEligibilityCharity;
  now?: Date;
}): IEligibilityResult => {
  // التأكد إن نوع التخزين معروف وموجود في حدود التخزين الآمن
  const validStorageType = Object.values(StorageTypeEnum).includes(
    donation.storageType,
  );

  const safeHours = validStorageType
    ? SAFE_WINDOW_HOURS[donation.storageType]
    : 0;

  // التحقق من صحة بيانات التبرع الأساسية
  const validPreparedAt = isValidDate(donation.preparedAt);
  const validAvailableFrom = isValidDate(donation.availableFrom);
  const validExpiresAt = isValidDate(donation.expiresAt);

  const validQuantity =
    typeof donation.quantityKg === "number" &&
    Number.isFinite(donation.quantityKg) &&
    donation.quantityKg > 0;

  const validCategory = Object.values(FoodCategoryEnum).includes(
    donation.category,
  );

  const validNow = isValidDate(now);

  const validData =
    validPreparedAt &&
    validAvailableFrom &&
    validExpiresAt &&
    validQuantity &&
    validStorageType &&
    validCategory &&
    validNow &&
    donation.preparedAt.getTime() <= donation.availableFrom.getTime() &&
    donation.availableFrom.getTime() <= donation.expiresAt.getTime() &&
    donation.preparedAt.getTime() <= donation.expiresAt.getTime();

  const windowHours = validData
    ? hoursBetween(donation.preparedAt, donation.expiresAt)
    : 0;

  // لازم يكون وقت إتاحة التبرع وصل بالفعل
  const availableNow =
    validData && donation.availableFrom.getTime() <= now.getTime();

  // التبرع لازم يكون لسه صالح
  const notExpired = validData && donation.expiresAt.getTime() > now.getTime();

  // التأكد إن فترة التخزين داخل الحد المسموح لنوع التخزين
  const safeWindow = validData && windowHours <= safeHours;

  // لو الجمعية مش محددة تصنيفات، بنعتبر إنها تقبل كل التصنيفات
  const accepted = charity.acceptedCategories ?? [];

  const categoryAccepted =
    accepted.length === 0 || accepted.includes(donation.category);

  const reasons: string[] = [];

  if (!validData) {
    reasons.push(
      "donation has missing or invalid data (quantity, category, storage type, or dates)",
    );
  }

  if (validData && !availableNow) {
    reasons.push("donation is not available for pickup yet");
  }

  if (validData && !notExpired) {
    reasons.push("donation has expired");
  }

  if (validData && !safeWindow) {
    reasons.push(
      `pickup window is ${windowHours}h, over the ${safeHours}h estimate for ${donation.storageType} storage`,
    );
  }

  if (validCategory && !categoryAccepted) {
    reasons.push(`charity does not accept ${donation.category} food`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    checks: {
      validData,
      availableNow,
      notExpired,
      safeWindow,
      categoryAccepted,
    },
    windowHours,
    safeHours,
  };
};
