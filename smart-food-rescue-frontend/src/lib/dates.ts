import type { Lang } from "./i18n";

// تنسيق التاريخ بنفس الترتيب في اللغتين: يوم شهر سنة، وبعده الوقت.
// بنبنيه بإيدينا بدل toLocaleString عشان الفواصل المايلة (/) بتقلب ترتيبها في RTL
// فتطلع "2026/12/10" بدل "10/12/2026".
const AR_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const monthNames = (lang: Lang): string[] =>
  lang === "ar" ? AR_MONTHS : EN_MONTHS;

const parse = (value: string | Date | null | undefined): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const dateLabel = (
  value: string | Date | null | undefined,
  lang: Lang,
  withTime = false,
): string => {
  const date = parse(value);
  if (!date) return "-";

  const months = monthNames(lang);
  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();

  const datePart =
    lang === "ar" ? `${day} ${month} ${year}` : `${day} ${month} ${year}`;
  if (!withTime) return datePart;

  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix =
    lang === "ar" ? (hours < 12 ? "ص" : "م") : hours < 12 ? "am" : "pm";

  return `${datePart}${lang === "ar" ? "،" : ","} ${hour12}:${minutes} ${suffix}`;
};
