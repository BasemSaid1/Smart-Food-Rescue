import type { Lang } from "./i18n";

// تنسيق التاريخ بنفس الترتيب في اللغتين: يوم شهر سنة، وبعده الوقت.
// بنبنيه بإيدنا بدل toLocaleString عشان الفواصل المايلة (/) بتقلب ترتيبها في RTL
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

// الأحد = 0 زي Date.getDay
const AR_WEEKDAYS = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const EN_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const monthNames = (lang: Lang): string[] =>
  lang === "ar" ? AR_MONTHS : EN_MONTHS;

const parse = (value: string | Date | null | undefined): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// الوقت لوحده بصيغة 12 ساعة: "1:20 م" أو "1:20 pm"
export const timeLabel = (
  value: string | Date | null | undefined,
  lang: Lang,
): string => {
  const date = parse(value);
  if (!date) return "-";

  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix =
    lang === "ar" ? (hours < 12 ? "ص" : "م") : hours < 12 ? "am" : "pm";

  return `${hour12}:${minutes} ${suffix}`;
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

  const datePart = `${day} ${month} ${year}`;
  if (!withTime) return datePart;

  return `${datePart}${lang === "ar" ? "،" : ","} ${timeLabel(date, lang)}`;
};

// "الخميس 10 ديسمبر 2026، 1:20 م": يوم الأسبوع بيمنع الخطأ في المواعيد
export const dateTimeWithWeekday = (
  value: string | Date | null | undefined,
  lang: Lang,
): string => {
  const date = parse(value);
  if (!date) return "-";

  const weekday =
    lang === "ar" ? AR_WEEKDAYS[date.getDay()] : EN_WEEKDAYS[date.getDay()];

  return `${weekday} ${dateLabel(date, lang, true)}`;
};

// مفتاح اليوم بالتوقيت المحلي: يستخدم في فصل رسايل الشات بالتاريخ
export const dayKey = (value: string | Date | null | undefined): string => {
  const date = parse(value);
  if (!date) return "";

  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${date.getFullYear()}-${month}-${day}`;
};

// "اليوم" / "أمس" / التاريخ الكامل: فاصل رسايل الشات
export const daySeparator = (
  value: string | Date | null | undefined,
  lang: Lang,
): string => {
  const key = dayKey(value);
  if (!key) return "-";

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (key === dayKey(now)) return lang === "ar" ? "اليوم" : "Today";
  if (key === dayKey(yesterday)) return lang === "ar" ? "أمس" : "Yesterday";

  return dateLabel(value, lang, false);
};

/**
 * قيمة input[type=datetime-local] من تاريخ محلي: "YYYY-MM-DDTHH:mm".
 * بنبنيها من مكونات الوقت المحلي نفسه، عشان مايحصلش انزياح.
 */
export const toLocalInput = (value: Date): string => {
  const pad = (part: number): string => String(part).padStart(2, "0");

  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(
    value.getDate(),
  )}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
};

/**
 * العكس: "YYYY-MM-DDTHH:mm" (توقيت محلي) → Date محلي.
 * new Date("2026-12-10T14:00") بيعتمد على تفسير المتصفح، وده اللي بيسبب
 * انزياح ساعة مع التوقيت الصيفي؛ هنا بنفكك النص ونبني التاريخ بمكوناته
 * المحلية، فالساعة اللي المستخدم كتبها هي اللي بتتحفظ.
 */
export const fromLocalInput = (
  value: string | null | undefined,
): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value ?? "");
  if (!match) return null;

  const [, year, month, day, hour, minute] = match;

  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    0,
    0,
  );

  return Number.isNaN(date.getTime()) ? null : date;
};

// اللي بيتبعت للباك إند: ISO UTC، ومن غير انزياح
export const localInputToIso = (
  value: string | null | undefined,
): string | null => fromLocalInput(value)?.toISOString() ?? null;
