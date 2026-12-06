import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ErrorBox } from "../components/Spinner";
import { CATEGORIES } from "../types";
import type { FoodCategory } from "../types";

type Step = "form" | "otp";

export const Signup = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("form");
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
    capacityKg: 50,
    lat: 30.0444,
    lng: 31.2357,
  });
  const [acceptedCategories, setAcceptedCategories] = useState<FoodCategory[]>(
    [...CATEGORIES],
  );
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form, value: string | number) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/auth/signup", {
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
          }),
          location: { lat: Number(form.lat), lng: Number(form.lng) },
        },
      });
      setStep("otp");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/auth/confirmEmail", {
        method: "PATCH",
        body: { email: form.email, otp },
      });
      const user = await login(form.email, form.password);
      navigate(user.role === "Donor" ? "/donor" : "/charity", {
        replace: true,
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <img src="/leaf.svg" alt="" className="h-9 w-9" />
          <div>
            <h1 className="text-lg font-semibold">Create an account</h1>
            <p className="text-sm text-slate-500">
              Join as a food donor or a charity
            </p>
          </div>
        </div>

        {step === "form" ? (
          <form onSubmit={submitForm} className="card space-y-4">
            {error ? <ErrorBox message={error} /> : null}

            <div className="grid grid-cols-2 gap-2">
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
                  {option === "Donor" ? "I have food to donate" : "I am a charity"}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">First name</label>
                <input
                  className="input"
                  value={form.firstName}
                  onChange={(event) => update("firstName", event.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">Last name</label>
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
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Organization name</label>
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
                    <label className="label">Daily capacity (kg)</label>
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
                  <label className="label">Food you accept</label>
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
                          {category}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Admin approval is needed before your charity can request food.
                  </p>
                </div>
              </>
            ) : null}

            <div>
              <label className="label">Email</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Password</label>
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
                <label className="label">Confirm password</label>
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Phone (optional)</label>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                />
              </div>
              <div>
                <label className="label">Address (optional)</label>
                <input
                  className="input"
                  value={form.address}
                  onChange={(event) => update("address", event.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Latitude</label>
                <input
                  type="number"
                  step="0.000001"
                  className="input"
                  value={form.lat}
                  onChange={(event) => update("lat", Number(event.target.value))}
                />
              </div>
              <div>
                <label className="label">Longitude</label>
                <input
                  type="number"
                  step="0.000001"
                  className="input"
                  value={form.lng}
                  onChange={(event) => update("lng", Number(event.target.value))}
                />
              </div>
            </div>

            <button className="btn-primary w-full" disabled={loading}>
              {loading ? "Creating..." : "Create account"}
            </button>

            <p className="text-center text-sm text-slate-500">
              Already registered?{" "}
              <Link to="/login" className="text-brand-700 hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={submitOtp} className="card space-y-4">
            {error ? <ErrorBox message={error} /> : null}
            <p className="text-sm text-slate-600">
              Enter the 6 digit code sent to <strong>{form.email}</strong>.
            </p>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              No email configured? The code is printed in the backend terminal.
            </p>
            <input
              className="input text-center text-lg tracking-[0.4em]"
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
              maxLength={6}
              required
            />
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? "Verifying..." : "Verify and continue"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
