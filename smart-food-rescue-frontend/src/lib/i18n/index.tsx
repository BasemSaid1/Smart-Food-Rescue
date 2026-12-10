import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ar } from "./ar";
import { dateLabel } from "../dates";

export type Lang = "en" | "ar";

const STORAGE_KEY = "sfr_lang";

// اللغة الحالية على مستوى الموديول، عشان الـ api يبعتها في كل طلب
let currentLang: Lang = "en";

export const getLang = (): Lang => currentLang;

export const localeOf = (lang: Lang): string =>
  lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB";

// اللغة: من لينك ?lang=ar لو موجود، وإلا من آخر اختيار محفوظ.
// الافتراضي عربي، والإنجليزي بيتفعّل بس لو المستخدم اختاره بنفسه.
const readStored = (): Lang => {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (fromUrl === "ar" || fromUrl === "en") return fromUrl;

    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
};

interface II18nValue {
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  // صفحات الدخول والتسجيل واستعادة الباسورد عربي دايمًا وبدون زرار تبديل:
  // الشاشة بتقفل اللغة على "ar" وهي مفتوحة وبترجعها زي ما كانت وهي خارجة.
  lockLang: (lang: Lang | null) => void;
  t: (text: string, vars?: Record<string, string | number>) => string;
  formatNumber: (value: number) => string;
  formatDate: (value: string | Date | null | undefined) => string;
}

// أكواد جاية من الباك إند (زي nextStep) محتاجة صياغة إنجليزي مفهومة
const en: Record<string, string> = {
  schedulePickup: "Schedule pickup",
  confirmPickup: "Confirm pickup",
  confirmPickupTime: "Confirm pickup time",
  rate: "Rate the charity",
  done: "Done",
};

// قيم جاية من الباك إند بصيغة PickupScheduled: بنفكها لكلمتين مقروءتين في الإنجليزي
const humanize = (text: string): string => {
  if (!/[a-z][A-Z]/.test(text) || /\s/.test(text)) return text;
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .split(" ")
    .map((word, index) =>
      index === 0 ? word : word.length > 1 ? word.toLowerCase() : word,
    )
    .join(" ");
};

const I18nContext = createContext<II18nValue | null>(null);

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(readStored);
  // لغة مقفولة مؤقتًا على شاشة معينة: صفحات الدخول والتسجيل عربي دايمًا
  const [locked, setLocked] = useState<Lang | null>(null);
  // اللغة اللي الشاشة بتترسم بيها فعلًا
  const active = locked ?? lang;

  const lockLang = useCallback((next: Lang | null) => {
    setLocked(next);
  }, []);

  // الاتجاه واللغة بيتحطوا على <html> عشان الصفحة كلها تتقلب RTL/LTR
  useEffect(() => {
    currentLang = active;
    const root = document.documentElement;
    root.lang = active;
    root.dir = active === "ar" ? "rtl" : "ltr";
  }, [active]);

  // الاختيار المحفوظ بيتغير من زرار التبديل جوه الموقع بس، مش من لغة مقفولة
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // التخزين مقفول في المتصفح: بنكمل باللغة الحالية بس
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLocked(null);
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLocked(null);
    setLangState((previous) => (previous === "ar" ? "en" : "ar"));
  }, []);

  const t = useCallback(
    (text: string, vars?: Record<string, string | number>): string => {
      const template =
        active === "ar" ? (ar[text] ?? text) : (en[text] ?? humanize(text));
      if (!vars) return template;

      return Object.entries(vars).reduce(
        (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
        template,
      );
    },
    [active],
  );

  const formatNumber = useCallback(
    (value: number): string =>
      new Intl.NumberFormat(localeOf(active)).format(value),
    [active],
  );

  const formatDate = useCallback(
    (value: string | Date | null | undefined): string =>
      dateLabel(value, active, true),
    [active],
  );

  const value = useMemo<II18nValue>(
    () => ({
      lang: active,
      dir: active === "ar" ? "rtl" : "ltr",
      setLang,
      toggleLang,
      lockLang,
      t,
      formatNumber,
      formatDate,
    }),
    [active, setLang, toggleLang, lockLang, t, formatNumber, formatDate],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = (): II18nValue => {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
};

// الاختصار اللي الشاشات بتستخدمه
export const useT = (): II18nValue["t"] => useI18n().t;
