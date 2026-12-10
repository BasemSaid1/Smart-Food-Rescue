import { useState } from "react";
import { api, errorMessage } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";

interface VerificationPayload {
  verified: boolean;
  sent: boolean;
  failed?: boolean;
}

// شريط للحسابات القديمة اللي اتعملت قبل ما التأكيد يبقى خطوة في التسجيل:
// الحسابات الجديدة مش بتوصل للتطبيق غير بعد ما تأكد الكود، فالشريط ده مش بيظهر لها.
// بيبعت كود 6 أرقام ويتأكد منه، ولو الـ SMTP مش مضبوط الكود بيتطبع في التيرمنال
// وبيظهر هنا في وضع التطوير.
export const EmailVerifyBanner = () => {
  const { t } = useI18n();
  const { user, refreshProfile } = useAuth();

  const [step, setStep] = useState<"idle" | "sent" | "done">("idle");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user || user.confirmedAt) return null;

  const sendCode = async () => {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await api<VerificationPayload>("/auth/resend-verification", {
        method: "POST",
        body: {},
      });

      setStep("sent");
      setMessage(
        response.data.sent
          ? t("We sent a 6-digit code to {email}.", { email: user.email })
          : t(
              "We could not send the code right now. Please try again in a moment.",
            ),
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await api("/auth/verify-email", {
        method: "POST",
        body: { email: user.email, code: code.trim() },
      });

      await refreshProfile();
      setStep("done");
      setMessage(t("Your email is verified."));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-5 rounded-xl border border-warn-100 bg-warn-50 px-4 py-3 text-sm text-warn-700">
      <p className="font-medium">{t("Your email is not verified yet")}</p>
      <p className="mt-1 text-xs">
        {t(
          "New accounts confirm their email during signup. This account was created before that step existed, and you can finish it here.",
        )}
      </p>

      {error ? <p className="mt-2 text-xs text-danger-700">{error}</p> : null}
      {message ? <p className="mt-2 text-xs">{message}</p> : null}
      {step === "idle" ? (
        <button
          type="button"
          className="btn-ghost mt-2"
          disabled={busy}
          onClick={() => void sendCode()}
        >
          {busy ? t("Sending...") : t("Send verification code")}
        </button>
      ) : null}

      {step === "sent" ? (
        <form onSubmit={verify} className="mt-2 flex flex-wrap items-end gap-2">
          <div>
            <label className="label">{t("6-digit code")}</label>
            <input
              className="input w-32 tracking-widest"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ""))
              }
              placeholder="000000"
            />
          </div>
          <button
            className="btn-primary"
            disabled={busy || code.length !== 6}
            type="submit"
          >
            {busy ? t("Checking...") : t("Verify email")}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => void sendCode()}
          >
            {t("Send a new code")}
          </button>
        </form>
      ) : null}
    </div>
  );
};
