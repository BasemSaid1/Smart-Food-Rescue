import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { ErrorBox } from "../components/Spinner";
import { LanguageToggle } from "../components/LanguageToggle";
import { useI18n } from "../lib/i18n";

export const ResetPassword = () => {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(t("Passwords do not match"));
      return;
    }

    setLoading(true);
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { token, password, confirmPassword },
      });
      setDone(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-3 flex justify-end">
          <LanguageToggle />
        </div>
        <form onSubmit={submit} className="card space-y-4">
          <h1 className="text-base font-semibold">
            {t("Choose a new password")}
          </h1>

          {!token ? (
            <ErrorBox
              message={t(
                "This reset link is missing its token. Request a new one.",
              )}
            />
          ) : null}
          {error ? <ErrorBox message={error} /> : null}

          {done ? (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              {t(
                "Your password was changed and all other sessions were signed out.",
              )}{" "}
              <Link to="/login" className="font-medium underline">
                {t("Sign in")}
              </Link>
            </div>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="password">
                  {t("New password")}
                </label>
                <input
                  id="password"
                  type="password"
                  className="input"
                  minLength={8}
                  maxLength={64}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label" htmlFor="confirmPassword">
                  {t("Confirm password")}
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  className="input"
                  minLength={8}
                  maxLength={64}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>

              <button
                className="btn-primary w-full"
                disabled={loading || !token}
              >
                {loading ? t("Saving...") : t("Change password")}
              </button>
            </>
          )}

          <p className="text-center text-sm text-slate-500">
            <Link
              to="/forgot-password"
              className="text-brand-700 hover:underline"
            >
              {t("Request a new link")}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
