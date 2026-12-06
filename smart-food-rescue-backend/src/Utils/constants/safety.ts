import { StorageTypeEnum } from "../enums/donation.enum";

// الحدود دي تقديرات تعليمية للمشروع، مش شهادة سلامة غذائية.
// الرقم = أقصى عدد ساعات بين وقت التحضير ووقت انتهاء الصلاحية لكل طريقة تخزين.
export const SAFE_WINDOW_HOURS: Record<StorageTypeEnum, number> = {
  [StorageTypeEnum.Ambient]: 4,
  [StorageTypeEnum.Chilled]: 24,
  [StorageTypeEnum.Frozen]: 72,
};

export const SAFETY_LIMIT_NOTE =
  "Educational estimate, not a food safety certificate. The donor sets the expiry time.";

export const safeWindowHours = (storageType: StorageTypeEnum): number =>
  SAFE_WINDOW_HOURS[storageType];

export const hoursBetween = (from: Date, to: Date): number =>
  Math.round(((to.getTime() - from.getTime()) / (1000 * 60 * 60)) * 10) / 10;

export const hoursLeftFromNow = (until: Date): number =>
  Math.round(((until.getTime() - Date.now()) / (1000 * 60 * 60)) * 10) / 10;
