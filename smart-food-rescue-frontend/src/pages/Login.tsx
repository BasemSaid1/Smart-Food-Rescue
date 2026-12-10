import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { errorMessage } from "../lib/api";
import { ErrorBox } from "../components/ui";
import { AuthShell } from "../components/AuthShell";
import { useI18n } from "../lib/i18n";

export const Login = () => {
  const { login, sessionExpired } = useAuth();
  const { t, lockLang } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // صفحة الدخول عربي دايمًا ومن غير زرار تبديل لغة
  useEffect(() => {
    lockLang("ar");
    return () => lockLang(null);
  }, [lockLang]);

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
    <AuthShell
      title={t("Sign in")}
      subtitle={t("Rescue surplus food, feed people")}
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <ErrorBox message={error} /> : null}
        {!error && sessionExpired ? (
          <ErrorBox message={t("Your session expired, please sign in again")} />
        ) : null}

        <div>
          <label className="label" htmlFor="email">
            {t("Email")}
          </label>
          <input
            id="email"
            type="email"
            className="input"
            placeholder="name@example.com"
            autoComplete="email"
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
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <div className="text-end text-sm">
          <Link to="/forgot-password" className="text-brand-700 hover:underline">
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
    </AuthShell>
  );
};
