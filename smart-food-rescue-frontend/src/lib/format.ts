import { getLang } from "./i18n";
import { dateLabel } from "./dates";

// كل التواريخ والأرقام بتتبع لغة الواجهة.
// في العربي بنستخدم أرقام لاتينية (nu-latn) مع ترتيب وتنسيق عربي،
// عشان الأرقام تفضل مفهومة وتتنقر صح والاتجاه يطلع مظبوط.
const isArabic = (): boolean => getLang() === "ar";

// عزل الاتجاه للنص المخلوط (رقم + وحدة) عشان الترتيب ميقلبش في RTL
const isolate = (value: string): string =>
  isArabic() ? `\u2068${value}\u2069` : value;

export const formatDate = (value?: string): string =>
  dateLabel(value, getLang(), false);

export const formatDateTime = (value?: string): string =>
  dateLabel(value, getLang(), true);

export const timeLeft = (value?: string): string => {
  if (!value) return "-";
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return isArabic() ? "منتهي" : "expired";

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (isArabic()) {
    if (hours >= 24)
      return `فاضل ${hours >= 48 ? `${Math.floor(hours / 24)} يوم` : "يوم"} ${hours % 24} س`;
    if (hours > 0) return `فاضل ${hours} س ${minutes} د`;
    return `فاضل ${minutes} د`;
  }

  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
};

// "6 km away" أو "600 m away"، وnull لو المسافة مش معروفة
export const distanceLabel = (km?: number | null): string | null => {
  if (typeof km !== "number" || !Number.isFinite(km)) return null;
  if (km < 1) {
    const meters = Math.max(50, Math.round(km * 1000));
    return isArabic() ? `على بعد ${isolate(`${meters} م`)}` : `${meters} m away`;
  }
  const value = km.toFixed(1);
  return isArabic() ? `على بعد ${isolate(`${value} كم`)}` : `${value} km away`;
};

export const personName = (person?: {
  firstName?: string;
  lastName?: string;
  organizationName?: string;
}): string => {
  if (!person) return isArabic() ? "غير معروف" : "Unknown";
  return (
    person.organizationName ??
    `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim()
  );
};

// "5 كجم · القاهرة" بدل "5 kg - Cairo": نفس الترتيب في اللغتين بدون قلب
export const joinMeta = (parts: Array<string | number | null | undefined>): string =>
  parts
    .filter((part) => part !== null && part !== undefined && part !== "")
    .join(isArabic() ? " · " : " · ");
