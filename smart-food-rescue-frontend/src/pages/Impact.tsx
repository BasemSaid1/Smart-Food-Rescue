import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, errorMessage } from "../lib/api";
import type { ImpactSummary } from "../types";
import { EmptyState, ErrorBox, Spinner } from "../components/Spinner";
import { formatDateTime } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { monthNames } from "../lib/dates";

const StatCard = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) => (
  <div className="card">
    <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
    {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
  </div>
);

// الشهر جاي من الباك إند بصيغة 2026-11 (وأحيانًا "Nov")، بنعرضه بلغة الواجهة
const EN_KEYS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const monthLabel = (key: string, lang: "en" | "ar"): string => {
  const months = monthNames(lang);
  const match = /^(\d{4})-(\d{1,2})$/.exec(key);
  if (match) return months[Number(match[2]) - 1] ?? key;
  const index = EN_KEYS.indexOf(key.slice(0, 3).toLowerCase());
  return index >= 0 ? months[index] : key;
};

export const Impact = () => {
  const { t, lang, formatNumber } = useI18n();
  const number = (value: number): string => formatNumber(value);
  const [summary, setSummary] = useState<ImpactSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api<ImpactSummary>("/impact/summary");
      setSummary(response.data);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = summary?.totals;
  const monthly = summary?.monthly ?? [];
  const categories = summary?.categories ?? [];
  const topCharities = summary?.topCharities ?? [];
  const maxCategoryKg = categories.reduce(
    (max, row) => Math.max(max, row.kg),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t("Impact")}</h1>
          <p className="text-sm text-slate-500">
            {t(
              "Every number here is calculated from donations that were actually delivered, not typed by hand.",
            )}
          </p>
        </div>
        <button type="button" className="btn-ghost" onClick={() => void load()}>
          {t("Refresh")}
        </button>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && totals ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("Meals rescued")}
              value={number(totals.mealsRescued)}
              hint={t("Estimated at 2.5 meals per kg")}
            />
            <StatCard
              label={t("Food saved")}
              value={`${number(totals.kgRescued)} ${t("kg")}`}
              hint={t("{count} donations completed", {
                count: number(totals.donationsCompleted),
              })}
            />
            <StatCard
              label={t("Charities served")}
              value={number(totals.charitiesServed)}
              hint={t("out of {count} registered", {
                count: number(totals.charitiesRegistered),
              })}
            />
            <StatCard
              label={t("Charity rating")}
              value={
                totals.averageRating === null
                  ? t("No ratings yet")
                  : `${totals.averageRating.toFixed(1)} / 5`
              }
              hint={
                totals.ratingsCount > 0
                  ? t("{count} ratings from donors", {
                      count: number(totals.ratingsCount),
                    })
                  : t("Donors rate the charity after delivery")
              }
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t("Deliveries confirmed")}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {number(totals.deliveries)}
              </p>
            </div>
            <div className="card">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t("Active donors")}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {number(totals.donorsActive)}
              </p>
            </div>
            <div className="card">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t("Last updated")}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {summary ? formatDateTime(summary.generatedAt) : "-"}
              </p>
            </div>
          </div>

          <div className="card">
            <p className="font-medium">{t("Meals rescued per month")}</p>
            <p className="mb-3 text-sm text-slate-500">
              {t("Last six months, from the delivery date of each donation.")}
            </p>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(value: string) => monthLabel(value, lang)}
                    tick={{ fontSize: 12, fill: "#6B7280" }}
                    stroke="#D7DBDF"
                  />
                  <YAxis tick={{ fontSize: 12, fill: "#6B7280" }} stroke="#D7DBDF" tickFormatter={(v: number) => number(v)} />
                  <Tooltip
                    formatter={(value: number) => [
                      t("{count} meals", { count: number(value) }),
                      t("Rescued"),
                    ]}
                    labelFormatter={(label: string) => monthLabel(label, lang)}
                  />
                  <Bar
                    dataKey="meals"
                    fill="#0A5741"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <p className="font-medium">{t("What gets rescued")}</p>
              <p className="mb-3 text-sm text-slate-500">
                {t("Delivered weight by food type.")}
              </p>

              {categories.length === 0 ? (
                <EmptyState
                  title={t("No deliveries yet")}
                  hint={t("This list fills up as donations are completed.")}
                />
              ) : (
                <ul className="space-y-3">
                  {categories.map((row) => (
                    <li key={row.category}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{t(row.category)}</span>
                        <span className="text-slate-500">
                          {number(row.kg)} {t("kg")} · {number(row.meals)}{" "}
                          {t("meals")}
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-brand-600"
                          style={{
                            width: `${maxCategoryKg > 0 ? Math.max(6, (row.kg / maxCategoryKg) * 100) : 0}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card">
              <p className="font-medium">{t("Top charities")}</p>
              <p className="mb-3 text-sm text-slate-500">
                {t("Ranked by the weight they collected.")}
              </p>

              {topCharities.length === 0 ? (
                <EmptyState
                  title={t("No charity has collected food yet")}
                  hint={t(
                    "Accepting a request puts a charity on this list once the food is delivered.",
                  )}
                />
              ) : (
                <ol className="divide-y divide-slate-100">
                  {topCharities.map((row, index) => (
                    <li
                      key={row.id}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                          {index + 1}
                        </span>
                        <span className="truncate text-sm font-medium">
                          {row.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs text-slate-500">
                        {number(row.kg)} {t("kg")} · {t("{count} pickups", { count: number(row.deliveries) })}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500">
            {t(
              "A meal is counted as 2.5 meals per kg of food, which is an estimate used for this project, not an official nutrition figure.",
            )}
          </p>
        </>
      ) : null}
    </div>
  );
};
