import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { errorMessage } from "../lib/api";
import { ErrorBox } from "../components/Spinner";
import { LanguageToggle } from "../components/LanguageToggle";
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
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <img src="/leaf.svg" alt="" className="h-9 w-9" />
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">{t("Smart Food Rescue")}</h1>
            <p className="text-sm text-slate-500">
              {t("Rescue surplus food, feed people")}
            </p>
          </div>
          <LanguageToggle className="ms-auto" />
        </div>

        <form onSubmit={submit} className="card space-y-4">
          <h2 className="text-base font-semibold">{t("Sign in")}</h2>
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

          <p className="text-center text-sm text-slate-500">
            {t("New here?")}{" "}
            <Link to="/signup" className="text-brand-700 hover:underline">
              {t("Create an account")}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
