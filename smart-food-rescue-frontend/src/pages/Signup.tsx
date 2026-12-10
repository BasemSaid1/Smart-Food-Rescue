import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ErrorBox } from "../components/Spinner";
import { LanguageToggle } from "../components/LanguageToggle";
import { useI18n } from "../lib/i18n";
import { MapPicker } from "../components/MapPicker";
import { CATEGORIES } from "../types";
import type { FoodCategory } from "../types";

const CAIRO = { lat: 30.0444, lng: 31.2357 };

export const Signup = () => {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [role, setRole] = useState<"Donor" | "Charity">("Donor");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    address: "",
    organizationName: "",
    registrationNumber: "",
    capacityKg: 50,
    lat: CAIRO.lat,
    lng: CAIRO.lng,
  });
  const [acceptedCategories, setAcceptedCategories] = useState<FoodCategory[]>([
    ...CATEGORIES,
  ]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // بعد إنشاء الحساب: خطوة تأكيد الإيميل بكود 6 أرقام
  const [verification, setVerification] = useState<{
    email: string;
    sent: boolean;
    failed?: boolean;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyError, setVerifyError] = useState("");
  const [verifying, setVerifying] = useState(false);

  const update = (key: keyof typeof form, value: string | number) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!Number.isFinite(form.lat) || !Number.isFinite(form.lng)) {
      setError(t("Pick your place on the map first."));
      return;
    }

    setLoading(true);
    try {
      const created = await api<{
        user: { _id: string };
        verification: { verified: boolean; sent: boolean; failed?: boolean };
      }>("/auth/signup", {
        method: "POST",
        body: {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          password: form.password,
          confirmPassword: form.confirmPassword,
          role,
          ...(form.phone && { phone: form.phone }),
          ...(form.address && { address: form.address }),
          ...(role === "Charity" && {
            organizationName: form.organizationName,
            capacityKg: Number(form.capacityKg),
            acceptedCategories,
            ...(form.registrationNumber && {
              registrationNumber: form.registrationNumber,
            }),
          }),
          // المكان اللي اختاره من الخريطة هو اللي بيتسجل مع الحساب
          location: { lat: Number(form.lat), lng: Number(form.lng) },
        },
      });
      await login(form.email, form.password);

      // بنعرض خطوة التأكيد الأول بدل ما نوديه للداشبورد على طول
      setVerification({
        email: form.email,
        sent: created.data.verification?.sent ?? false,
        ...(created.data.verification?.failed ? { failed: true } : {}),
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  const finish = () => {
    navigate(role === "Donor" ? "/donor" : "/charity", { replace: true });
  };

  const verifyEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!verification) return;

    setVerifying(true);
    setVerifyError("");

    try {
      await api("/auth/verify-email", {
        method: "POST",
        body: { email: verification.email, code: verifyCode.trim() },
      });
      finish();
    } catch (caught) {
      setVerifyError(errorMessage(caught));
    } finally {
      setVerifying(false);
    }
  };

  const resendCode = async () => {
    if (!verification) return;

    setVerifying(true);
    setVerifyError("");

    try {
      const response = await api<{
        verified: boolean;
        sent: boolean;
        failed?: boolean;
      }>("/auth/resend-verification", { method: "POST", body: {} });

      setVerification({
        email: verification.email,
        sent: response.data.sent,
        ...(response.data.failed ? { failed: true } : {}),
      });
    } catch (caught) {
      setVerifyError(errorMessage(caught));
    } finally {
      setVerifying(false);
    }
  };

  // شاشة تأكيد الإيميل بعد إنشاء الحساب
  if (verification) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3">
            <img src="/leaf.svg" alt="" className="h-9 w-9" />
            <div>
              <h1 className="text-lg font-semibold">{t("Confirm your email")}</h1>
              <p className="text-sm text-slate-500">
                {verification.sent
                  ? t("We sent a 6-digit code to {email}.", {
                      email: verification.email,
                    })
                  : t(
                      "We could not send the code right now. Please tap Send a new code and try again.",
                    )}
              </p>
            </div>
          </div>

          <form onSubmit={verifyEmail} className="card space-y-4">
            {verifyError ? <ErrorBox message={verifyError} /> : null}

            <div>
              <label className="label">{t("6-digit code")}</label>
              <input
                className="input text-center text-lg tracking-[0.4em]"
                inputMode="numeric"
                maxLength={6}
                value={verifyCode}
                onChange={(event) =>
                  setVerifyCode(event.target.value.replace(/\D/g, ""))
                }
                placeholder="000000"
                required
              />
            </div>

            <button
              className="btn-primary w-full"
              type="submit"
              disabled={verifying || verifyCode.length !== 6}
            >
              {verifying ? t("Checking...") : t("Confirm email")}
            </button>

            <p className="text-xs text-slate-500">
              {t("You need the code to finish creating your account.")}
            </p>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                className="text-brand-700 hover:underline"
                disabled={verifying}
                onClick={() => void resendCode()}
              >
                {t("Send a new code")}
              </button>
              <Link to="/login" className="text-slate-500 hover:underline">
                {t("Sign in instead")}
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <img src="/leaf.svg" alt="" className="h-9 w-9" />
          <div>
            <h1 className="text-lg font-semibold">
              {t("Create an account")}
            </h1>
            <p className="text-sm text-slate-500">
              {t("Join as a food donor or a charity")}
            </p>
          </div>
          <LanguageToggle className="ms-auto" />
        </div>

        <form onSubmit={submitForm} className="space-y-4">
          <div className="card space-y-4">
            {error ? <ErrorBox message={error} /> : null}

            <div className="grid gap-2 sm:grid-cols-2">
              {(["Donor", "Charity"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRole(option)}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    role === option
                      ? "border-brand-600 bg-brand-50 font-medium text-brand-700"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {option === "Donor"
                    ? t("I have food to donate")
                    : t("I am a charity")}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("First name")}</label>
                <input
                  className="input"
                  value={form.firstName}
                  onChange={(event) => update("firstName", event.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">{t("Last name")}</label>
                <input
                  className="input"
                  value={form.lastName}
                  onChange={(event) => update("lastName", event.target.value)}
                  required
                />
              </div>
            </div>

            {role === "Charity" ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">{t("Organization name")}</label>
                    <input
                      className="input"
                      value={form.organizationName}
                      onChange={(event) =>
                        update("organizationName", event.target.value)
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="label">{t("Daily capacity (kg)")}</label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      value={form.capacityKg}
                      onChange={(event) =>
                        update("capacityKg", Number(event.target.value))
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="label">
                    {t("Registration number (optional)")}
                  </label>
                  <input
                    className="input"
                    value={form.registrationNumber}
                    onChange={(event) =>
                      update("registrationNumber", event.target.value)
                    }
                    placeholder={t(
                      "The charity registration number, if you have one",
                    )}
                  />
                </div>

                <div>
                  <label className="label">{t("Food you accept")}</label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((category) => {
                      const checked = acceptedCategories.includes(category);
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() =>
                            setAcceptedCategories((current) =>
                              checked
                                ? current.filter((item) => item !== category)
                                : [...current, category],
                            )
                          }
                          className={`rounded-full border px-3 py-1 text-xs ${
                            checked
                              ? "border-brand-600 bg-brand-50 text-brand-700"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          {t(category)}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {t(
                      "Admin approval is needed before your charity can request food.",
                    )}
                  </p>
                </div>
              </>
            ) : null}

            <div>
              <label className="label">{t("Email")}</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("Password")}</label>
                <input
                  type="password"
                  className="input"
                  value={form.password}
                  onChange={(event) => update("password", event.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <div>
                <label className="label">{t("Confirm password")}</label>
                <input
                  type="password"
                  className="input"
                  value={form.confirmPassword}
                  onChange={(event) =>
                    update("confirmPassword", event.target.value)
                  }
                  required
                  minLength={8}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("Phone (optional)")}</label>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  placeholder="01xxxxxxxxx"
                />
              </div>
              <div>
                <label className="label">{t("Address")}</label>
                <input
                  className="input"
                  value={form.address}
                  onChange={(event) => update("address", event.target.value)}
                  placeholder={t(
                    "Filled from the map when you pick a place",
                  )}
                  required
                  minLength={3}
                />
              </div>
            </div>
          </div>

          <div className="card space-y-3">
            <div>
              <p className="font-medium">{t("Your place on the map")}</p>
              <p className="text-sm text-slate-500">
                {role === "Charity"
                  ? t(
                      "This is your charity address. Donations are ranked for you by distance from this point.",
                    )
                  : t(
                      "This is where charities will collect the food. It is saved with your account and used for every donation.",
                    )}
              </p>
            </div>

            <MapPicker
              lat={form.lat}
              lng={form.lng}
              hint={t(
                "Search your area, tap the map or drag the pin. Whatever the pin sits on is what gets saved.",
              )}
              onChange={(lat, lng, label) => {
                update("lat", lat);
                update("lng", lng);
                if (label && !form.address) update("address", label);
              }}
            />
          </div>

          <button className="btn-primary w-full" disabled={loading}>
            {loading ? t("Creating...") : t("Create an account")}
          </button>

          <p className="text-center text-sm text-slate-500">
            {t("Already registered?")}{" "}
            <Link to="/login" className="text-brand-700 hover:underline">
              {t("Sign in")}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
