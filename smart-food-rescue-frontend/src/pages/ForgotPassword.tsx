import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { ErrorBox } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { AuthShell } from "../components/AuthShell";

export const ForgotPassword = () => {
  const { t, lockLang } = useI18n();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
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
    <AuthShell
      title={t("Forgot your password?")}
      subtitle={t(
        "Enter your account email and we will send you a link to choose a new password.",
      )}
    >
      <form onSubmit={submit} className="space-y-4">
          {error ? <ErrorBox message={error} /> : null}

          {sent ? (
            <div className="space-y-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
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

        <p className="text-center text-sm text-ink-500">
          <Link to="/login" className="text-brand-700 hover:underline">
            {t("Back to sign in")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};
