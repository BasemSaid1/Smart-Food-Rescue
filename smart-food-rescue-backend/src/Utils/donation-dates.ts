import { parseInstant } from "./dates/iso-date";

export interface IDonationDates {
  preparedAt: Date;
  availableFrom: Date;
  expiresAt: Date;
}

// القيم ممكن تيجي Date من الـ validation أو نص ISO من مسار تاني
type DateLike = Date | string | number;

const asDate = (value: DateLike | undefined): Date | null => {
  if (value === undefined) return null;
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value;

  return parseInstant(value);
};

// بيدمج التواريخ الجديدة مع الموجودة ويرجّع رسالة الخطأ لو الترتيب بايظ.
// لازم: preparedAt <= availableFrom < expiresAt، وexpiresAt لسه في المستقبل
// لو اتبعتت في التعديل.
export const validateDonationDates = ({
  current,
  changes,
  now = new Date(),
}: {
  current: IDonationDates;
  changes: Partial<Record<keyof IDonationDates, DateLike>>;
  now?: Date;
}): string | null => {
  const preparedAt =
    changes.preparedAt === undefined
      ? current.preparedAt
      : asDate(changes.preparedAt);
  const availableFrom =
    changes.availableFrom === undefined
      ? current.availableFrom
      : asDate(changes.availableFrom);
  const expiresAt =
    changes.expiresAt === undefined ? current.expiresAt : asDate(changes.expiresAt);

  if (!preparedAt) return "Invalid preparedAt date";
  if (!availableFrom) return "Invalid availableFrom date";
  if (!expiresAt) return "Invalid expiresAt date";

  if (changes.preparedAt && preparedAt.getTime() > now.getTime())
    return "preparedAt cannot be in the future";

  if (availableFrom.getTime() < preparedAt.getTime())
    return "availableFrom cannot be before preparedAt";

  if (expiresAt.getTime() <= availableFrom.getTime())
    return "expiresAt must be after availableFrom";

  if (changes.expiresAt && expiresAt.getTime() <= now.getTime())
    return "expiresAt must be in the future";

  return null;
};
