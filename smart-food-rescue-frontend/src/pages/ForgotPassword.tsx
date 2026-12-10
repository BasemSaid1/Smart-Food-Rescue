import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { ErrorBox } from "../components/Spinner";
import { LanguageToggle } from "../components/LanguageToggle";
import { useI18n } from "../lib/i18n";

export const ForgotPassword = () => {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      setSent(true);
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
            {t("Forgot your password?")}
          </h1>
          <p className="text-sm text-slate-500">
            {t(
              "Enter your account email and we will send you a link to choose a new password.",
            )}
          </p>

          {error ? <ErrorBox message={error} /> : null}

          {sent ? (
            <div className="space-y-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              <p>
                {t(
                  "If this email has an account, a reset link is on its way. The link is valid for 30 minutes and works once.",
                )}
              </p>
              <p className="text-xs">
                {t(
                  "Nothing arrived after a few minutes? Check the spam folder, then try again.",
                )}
              </p>
            </div>
          ) : (
            <>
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

              <button className="btn-primary w-full" disabled={loading}>
                {loading ? t("Sending...") : t("Send reset link")}
              </button>
            </>
          )}

          <p className="text-center text-sm text-slate-500">
            <Link to="/login" className="text-brand-700 hover:underline">
              {t("Back to sign in")}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
