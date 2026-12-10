import { Link } from "react-router-dom";
import { useT } from "../lib/i18n";

export const NotFound = () => {
  const t = useT();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3">
      <p className="text-3xl font-semibold text-slate-700">404</p>
      <p className="text-sm text-slate-500">{t("This page does not exist.")}</p>
      <Link to="/" className="btn-primary">
        {t("Go home")}
      </Link>
    </div>
  );
};
