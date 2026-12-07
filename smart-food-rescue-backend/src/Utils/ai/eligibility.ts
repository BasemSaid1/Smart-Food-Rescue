import { FoodCategoryEnum, StorageTypeEnum } from "../enums/donation.enum";
import { SAFE_WINDOW_HOURS, hoursBetween } from "../constants/safety";

export interface IEligibilityDonation {
  category: FoodCategoryEnum;
  preparedAt: Date;
  storageType: StorageTypeEnum;
  expiresAt: Date;
  availableFrom?: Date;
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
  const safeHours = SAFE_WINDOW_HOURS[donation.storageType] ?? 4;

  const validData =
    isValidDate(donation.preparedAt) &&
    isValidDate(donation.expiresAt) &&
    donation.preparedAt.getTime() <= donation.expiresAt.getTime() &&
    (donation.availableFrom === undefined ||
      isValidDate(donation.availableFrom));

  const windowHours = validData
    ? hoursBetween(donation.preparedAt, donation.expiresAt)
    : 0;

  const availableNow =
    !validData ||
    donation.availableFrom === undefined ||
    donation.availableFrom.getTime() <= now.getTime();

  const notExpired = validData && donation.expiresAt.getTime() > now.getTime();
  const safeWindow = validData && windowHours <= safeHours;

  const accepted = charity.acceptedCategories ?? [];
  const categoryAccepted =
    accepted.length === 0 || accepted.includes(donation.category);

  const reasons: string[] = [];
  if (!validData)
    reasons.push("donation has missing or invalid preparation / expiry times");
  if (validData && !availableNow)
    reasons.push("donation is not available for pickup yet");
  if (validData && !notExpired) reasons.push("donation has expired");
  if (validData && !safeWindow)
    reasons.push(
      `pickup window is ${windowHours}h, over the ${safeHours}h estimate for ${donation.storageType} storage`,
    );
  if (!categoryAccepted)
    reasons.push(`charity does not accept ${donation.category} food`);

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
