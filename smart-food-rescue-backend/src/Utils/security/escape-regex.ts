// بنحول نص البحث لنص عادي قبل ما نحطه في $regex، عشان رموز زي ( أو * أو .
// ماتتفسرش كـ regex (بتكسر الاستعلام أو بتقلّ الأداء).
export const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
