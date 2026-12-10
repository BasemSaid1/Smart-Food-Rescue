import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { errorMessage } from "../lib/api";
import { ErrorBox } from "../components/Spinner";
import { LanguageToggle } from "../components/LanguageToggle";
import { Leaf } from "../components/Leaf";
import { useI18n } from "../lib/i18n";

export const Login = () => {
  const { login, sessionExpired } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(
        user.role === "Donor"
          ? "/donor"
          : user.role === "Charity"
            ? "/charity"
            : "/admin",
        { replace: true },
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* لوحة الهوية: محايد غامق + لون أساسي واحد */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink-900 px-12 py-14 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white">
            <Leaf className="h-6 w-6" />
          </span>
          <p className="text-sm font-semibold tracking-tight">
            {t("Smart Food Rescue")}
          </p>
        </div>

        <div>
          <div className="mb-6 h-px w-14 bg-brand-500" />
          <h1 className="max-w-sm text-[30px] font-semibold leading-[1.2] tracking-tight">
            {t("Rescue surplus food, feed people")}
          </h1>
        </div>

        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-white/35">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
          <span>{t("Smart Food Rescue")}</span>
        </div>
      </div>

      <div className="flex min-h-screen items-start justify-center px-5 pb-10 pt-16 lg:min-h-0 lg:items-center lg:py-10">
        <div className="w-full max-w-sm">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
              <Leaf className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold">{t("Smart Food Rescue")}</p>
          </div>

          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                {t("Sign in")}
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                {t("Rescue surplus food, feed people")}
              </p>
            </div>
            <LanguageToggle />
          </div>

          <form onSubmit={submit} className="card space-y-4">
            {error ? <ErrorBox message={error} /> : null}
            {!error && sessionExpired ? (
              <ErrorBox
                message={t("Your session expired, please sign in again")}
              />
            ) : null}

            <div>
              <label className="label" htmlFor="email">
                {t("Email")}
              </label>
              <input
                id="email"
                type="email"
                className="input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div>
              <label className="label" htmlFor="password">
                {t("Password")}
              </label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            <div className="text-end text-sm">
              <Link
                to="/forgot-password"
                className="text-brand-700 hover:underline"
              >
                {t("Forgot your password?")}
              </Link>
            </div>

            <button className="btn-primary w-full" disabled={loading}>
              {loading ? t("Signing in...") : t("Sign in")}
            </button>

            <p className="text-center text-sm text-ink-500">
              {t("New here?")}{" "}
              <Link to="/signup" className="text-brand-700 hover:underline">
                {t("Create an account")}
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
