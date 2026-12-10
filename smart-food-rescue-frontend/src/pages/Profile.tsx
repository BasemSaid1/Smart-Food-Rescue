import { useState } from "react";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ErrorBox, PageHeader, SectionCard, SuccessBox } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { MapPicker } from "../components/MapPicker";
import { CATEGORIES } from "../types";
import type { FoodCategory } from "../types";

const CAIRO = { lat: 30.0444, lng: 31.2357 };

export const Profile = () => {
  const { t } = useI18n();
  const { user, refreshProfile } = useAuth();

  const [form, setForm] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    phone: user?.phone ?? "",
    address: user?.address ?? "",
    organizationName: user?.organizationName ?? "",
    registrationNumber: user?.registrationNumber ?? "",
    capacityKg: user?.capacityKg ?? 50,
    lat: user?.location?.lat ?? CAIRO.lat,
    lng: user?.location?.lng ?? CAIRO.lng,
  });
  const [categories, setCategories] = useState<FoodCategory[]>(
    user?.acceptedCategories?.length ? user.acceptedCategories : [...CATEGORIES],
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const update = (key: keyof typeof form, value: string | number) => {
    setSaved(false);
    setForm((current) => ({ ...current, [key]: value }));
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);

    const trimmed = (value: string) => value.trim();
    const isCharity = user.role === "Charity";

    try {
      await api("/users/profile", {
        method: "PATCH",
        body: {
          ...(trimmed(form.firstName).length >= 3 && {
            firstName: trimmed(form.firstName),
          }),
          ...(trimmed(form.lastName).length >= 3 && {
            lastName: trimmed(form.lastName),
          }),
          ...(trimmed(form.phone).length >= 10 && {
            phone: trimmed(form.phone),
          }),
          ...(trimmed(form.address).length >= 3 && {
            address: trimmed(form.address),
          }),
          ...(isCharity && {
            ...(trimmed(form.organizationName).length >= 3 && {
              organizationName: trimmed(form.organizationName),
            }),
            ...(trimmed(form.registrationNumber).length >= 3 && {
              registrationNumber: trimmed(form.registrationNumber),
            }),
            capacityKg: Number(form.capacityKg) || 0,
            acceptedCategories: categories,
          }),
          ...(Number.isFinite(form.lat) &&
            Number.isFinite(form.lng) && {
              location: { lat: Number(form.lat), lng: Number(form.lng) },
            }),
        },
      });

      await refreshProfile();
      setSaved(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("My Profile")}
        description={
          user.role === "Charity"
            ? t(
                "Your location, capacity and accepted food decide which donations you get and how they are ranked.",
              )
            : t(
                "Your location is used as the default pickup point for new donations.",
              )
        }
      />

      <SectionCard
        title={t("Account")}
        actions={
          user.role === "Charity" ? (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => void refreshProfile()}
            >
              {t("Check verification")}
            </button>
          ) : null
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{user.email}</p>
          <p className="text-xs text-ink-500">
            {t(`${user.role} account`)}
            {user.role === "Charity"
              ? ` - ${t("verification")}: ${t(
                  user.verificationStatus ?? "Pending",
                )}`
              : ""}
          </p>
        </div>
        </div>
      </SectionCard>

      <form onSubmit={save} className="space-y-4">
        <SectionCard title={t("Personal details")}>
          {error ? <ErrorBox message={error} /> : null}
          {saved ? <SuccessBox message={t("Profile saved.")} /> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t("First name")}</label>
              <input
                className="input"
                value={form.firstName}
                onChange={(event) => update("firstName", event.target.value)}
                required
                minLength={3}
              />
            </div>
            <div>
              <label className="label">{t("Last name")}</label>
              <input
                className="input"
                value={form.lastName}
                onChange={(event) => update("lastName", event.target.value)}
                required
                minLength={3}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t("Phone")}</label>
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
              />
            </div>
          </div>

          {user.role === "Charity" ? (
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
                  {t("Registration number")}
                </label>
                <input
                  className="input"
                  value={form.registrationNumber}
                  onChange={(event) =>
                    update("registrationNumber", event.target.value)
                  }
                />
              </div>

              <div>
                <label className="label">{t("Food you accept")}</label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((category) => {
                    const checked = categories.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => {
                          setSaved(false);
                          setCategories((current) =>
                            checked
                              ? current.filter((item) => item !== category)
                              : [...current, category],
                          );
                        }}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          checked
                            ? "border-brand-600 bg-brand-50 text-brand-700"
                            : "border-ink-200 bg-white text-ink-600"
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-xs text-ink-500">
                  {t(
                    "Donations outside these categories are filtered out before ranking.",
                  )}
                </p>
              </div>
            </>
          ) : null}
        </SectionCard>

        <SectionCard title={t("Your location")}>
          <div>
            <p className="font-medium text-ink-800">{t("Your location")}</p>
            <p className="text-sm text-ink-500">
              {user.role === "Charity"
                ? t(
                    "AI picks and the distance on every donation are measured from this point.",
                  )
                : t(
                    "Every new donation starts from this point unless you move the pin.",
                  )}
            </p>
          </div>

          <MapPicker
            lat={form.lat}
            lng={form.lng}
            onChange={(lat, lng, label) => {
              update("lat", lat);
              update("lng", lng);
              if (label && !form.address) update("address", label);
            }}
          />
        </SectionCard>

        <button className="btn-primary w-full sm:w-auto" disabled={saving}>
          {saving ? t("Saving...") : t("Save profile")}
        </button>
      </form>
    </div>
  );
};
