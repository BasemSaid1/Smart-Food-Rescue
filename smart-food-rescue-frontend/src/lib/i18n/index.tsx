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

export type Lang = "en" | "ar";

const STORAGE_KEY = "sfr_lang";

// اللغة الحالية على مستوى الموديول، عشان الـ api يبعتها في كل طلب
let currentLang: Lang = "en";

export const getLang = (): Lang => currentLang;

export const localeOf = (lang: Lang): string =>
  lang === "ar" ? "ar-EG" : "en-GB";

// اللغة: من لينك ?lang=ar لو موجود، وإلا من آخر اختيار محفوظ
const readStored = (): Lang => {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (fromUrl === "ar" || fromUrl === "en") return fromUrl;

    return localStorage.getItem(STORAGE_KEY) === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
};

interface II18nValue {
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (text: string, vars?: Record<string, string | number>) => string;
  formatNumber: (value: number) => string;
  formatDate: (value: string | Date | null | undefined) => string;
}

const I18nContext = createContext<II18nValue | null>(null);

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(readStored);

  // الاتجاه واللغة بيتحطوا على <html> عشان الصفحة كلها تتقلب RTL/LTR
  useEffect(() => {
    currentLang = lang;
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";

    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // التخزين مقفول في المتصفح: بنكمل باللغة الحالية بس
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((previous) => (previous === "ar" ? "en" : "ar"));
  }, []);

  const t = useCallback(
    (text: string, vars?: Record<string, string | number>): string => {
      const template = lang === "ar" ? (ar[text] ?? text) : text;
      if (!vars) return template;

      return Object.entries(vars).reduce(
        (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
        template,
      );
    },
    [lang],
  );

  const formatNumber = useCallback(
    (value: number): string =>
      new Intl.NumberFormat(localeOf(lang)).format(value),
    [lang],
  );

  const formatDate = useCallback(
    (value: string | Date | null | undefined): string => {
      if (!value) return "-";
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return "-";

      return new Intl.DateTimeFormat(localeOf(lang), {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
    },
    [lang],
  );

  const value = useMemo<II18nValue>(
    () => ({
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      setLang,
      toggleLang,
      t,
      formatNumber,
      formatDate,
    }),
    [lang, setLang, toggleLang, t, formatNumber, formatDate],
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
