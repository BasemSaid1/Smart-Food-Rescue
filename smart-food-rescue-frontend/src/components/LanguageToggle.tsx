import { useI18n } from "../lib/i18n";

// زرار تبديل اللغة: عربي / إنجليزي
export const LanguageToggle = ({ className = "" }: { className?: string }) => {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      className={`inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs ${className}`}
      role="group"
      aria-label={t("Language")}
    >
      <button
        type="button"
        onClick={() => setLang("ar")}
        aria-pressed={lang === "ar"}
        className={`rounded-md px-2 py-1 ${
          lang === "ar"
            ? "bg-brand-600 text-white"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        {t("Arabic")}
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`rounded-md px-2 py-1 ${
          lang === "en"
            ? "bg-brand-600 text-white"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        {t("English")}
      </button>
    </div>
  );
};
