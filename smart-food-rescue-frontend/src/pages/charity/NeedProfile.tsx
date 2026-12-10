import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { CATEGORIES, type CharityNeed, type FoodCategory } from "../../types";

// بروفايل احتياج الجمعية: بيدخل في المطابقة الذكية مع المسافة والسعة
export const NeedProfile = () => {
  const { t, formatNumber } = useI18n();
  const [need, setNeed] = useState<CharityNeed | null>(null);
  const [areas, setAreas] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api<{ need: CharityNeed }>("/needs");
      setNeed(response.data.need);
      setAreas((response.data.need.areas ?? []).join(", "));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleCategory = (category: FoodCategory) => {
    if (!need) return;

    const has = need.foodTypes.includes(category);

    setNeed({
      ...need,
      foodTypes: has
        ? need.foodTypes.filter((item) => item !== category)
        : [...need.foodTypes, category],
    });
  };

  const save = async () => {
    if (!need) return;

    setSaving(true);
    setError("");
    setSaved("");
    try {
      const response = await api<{ need: CharityNeed }>("/needs", {
        method: "PUT",
        body: {
          foodTypes: need.foodTypes,
          areas: areas
            .split(",")
            .map((area) => area.trim())
            .filter(Boolean),
          ...(need.targetKgPerWeek !== null
            ? { targetKgPerWeek: need.targetKgPerWeek }
            : {}),
          ...(need.dailyCapacityKg !== null
            ? { dailyCapacityKg: need.dailyCapacityKg }
            : {}),
          ...(need.notes !== undefined ? { notes: need.notes } : {}),
          isActive: need.isActive,
        },
      });
      setNeed(response.data.need);
      setSaved(t("Need Profile Saved"));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("Need Profile")}</h1>
        <p className="text-sm text-slate-500">
          {t(
            "Tell us what your charity needs. The smart matching reads this with distance and capacity.",
          )}
        </p>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {saved ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {saved}
        </div>
      ) : null}

      {need ? (
        <div className="card space-y-5">
          <div>
            <p className="label">{t("Food types you need")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((category) => {
                const active = need.foodTypes.includes(category);

                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => toggleCategory(category)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      active
                        ? "bg-brand-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {t(category)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">{t("Weekly target (kg)")}</label>
              <input
                type="number"
                min={0}
                className="input w-full"
                value={need.targetKgPerWeek ?? ""}
                onChange={(event) =>
                  setNeed({
                    ...need,
                    targetKgPerWeek:
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className="label">{t("Daily capacity (kg)")}</label>
              <input
                type="number"
                min={0}
                className="input w-full"
                value={need.dailyCapacityKg ?? ""}
                onChange={(event) =>
                  setNeed({
                    ...need,
                    dailyCapacityKg:
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                  })
                }
              />
            </div>
          </div>

          <div>
            <label className="label">{t("Service areas")}</label>
            <input
              className="input w-full"
              value={areas}
              onChange={(event) => setAreas(event.target.value)}
              placeholder={t("Cairo, Giza")}
            />
            <p className="mt-1 text-xs text-slate-500">
              {t("Separate areas with a comma.")}
            </p>
          </div>

          <div>
            <label className="label">{t("Note")}</label>
            <input
              className="input w-full"
              maxLength={300}
              value={need.notes ?? ""}
              onChange={(event) =>
                setNeed({ ...need, notes: event.target.value })
              }
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={need.isActive}
              onChange={(event) =>
                setNeed({ ...need, isActive: event.target.checked })
              }
            />
            {t("Use this profile in matching")}
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn-primary"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? t("Saving...") : t("Save")}
            </button>
            {need.targetKgPerWeek ? (
              <p className="text-xs text-slate-500">
                {t("{count} kg per week", {
                  count: formatNumber(need.targetKgPerWeek),
                })}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};
