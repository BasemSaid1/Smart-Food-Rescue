export interface IDonationDates {
  preparedAt: Date;
  availableFrom: Date;
  expiresAt: Date;
}

// بيدمج التواريخ الجديدة مع الموجودة ويرجّع رسالة الخطأ لو الترتيب بايظ.
// لازم: preparedAt <= availableFrom < expiresAt، وexpiresAt لسه في المستقبل
// لو اتبعتت في التعديل.
export const validateDonationDates = ({
  current,
  changes,
  now = new Date(),
}: {
  current: IDonationDates;
  changes: Partial<IDonationDates>;
  now?: Date;
}): string | null => {
  const merged: IDonationDates = {
    preparedAt: changes.preparedAt ?? current.preparedAt,
    availableFrom: changes.availableFrom ?? current.availableFrom,
    expiresAt: changes.expiresAt ?? current.expiresAt,
  };

  if (changes.preparedAt && changes.preparedAt.getTime() > now.getTime())
    return "preparedAt cannot be in the future";

  if (merged.availableFrom.getTime() < merged.preparedAt.getTime())
    return "availableFrom cannot be before preparedAt";

  if (merged.expiresAt.getTime() <= merged.availableFrom.getTime())
    return "expiresAt must be after availableFrom";

  if (changes.expiresAt && changes.expiresAt.getTime() <= now.getTime())
    return "expiresAt must be in the future";

  return null;
};
