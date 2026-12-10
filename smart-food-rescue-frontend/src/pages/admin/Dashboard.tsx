import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, errorMessage } from "../../lib/api";
import type {
  CancelReasonCode,
  CancellationReasonRow,
  DeliveryStageRow,
  MonthlyPoint,
  StatsOverview,
} from "../../types";
import { ErrorBox, PageHeader, SectionCard, Spinner } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import { monthNames } from "../../lib/dates";

// أكواد أسباب الإلغاء الجاية من الباك إند، ومفتاح الترجمة بتاع كل كود
const reasonLabel: Record<CancelReasonCode, string> = {
  DONOR_COULD_NOT_KEEP: "Donor could not keep the food",
  FOOD_NO_LONGER_SAFE: "Food was no longer safe",
  PICKUP_TIME_MISMATCH: "Pickup time did not work",
  CHARITY_COULD_NOT_COLLECT: "Charity could not collect it",
  NO_LONGER_NEEDED: "No longer needed",
  DUPLICATE_REQUEST: "Duplicate request",
  CHARITY_SELECTED: "Another charity was selected",
  OTHER: "Other reasons",
};

const StatCard = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) => (
  <div className="rounded-xl border border-ink-200 bg-white px-4 py-3">
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">
      {label}
    </p>
    <p className="mt-1 text-xl font-semibold text-ink-900">{value}</p>
    {hint ? <p className="mt-0.5 text-xs text-ink-500">{hint}</p> : null}
  </div>
);

const EN_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

// الشهر جاي "2026-11" أو "Nov"، بنعرضه بلغة الواجهة
const monthLabel = (key: string, lang: "en" | "ar"): string => {
  const months = monthNames(lang);
  const match = /^(\d{4})-(\d{1,2})$/.exec(key);
  if (match) return months[Number(match[2]) - 1] ?? key;
  const index = EN_KEYS.indexOf(key.slice(0, 3).toLowerCase());
  return index >= 0 ? months[index] : key;
};

export const AdminDashboard = () => {
  const { t, lang, formatNumber } = useI18n();
  const [overview, setOverview] = useState<StatsOverview | null>(null);
  const [monthly, setMonthly] = useState<MonthlyPoint[]>([]);
  const [stages, setStages] = useState<DeliveryStageRow[]>([]);
  const [reasons, setReasons] = useState<CancellationReasonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{
      overview: StatsOverview;
      monthly: MonthlyPoint[];
      deliveryStages?: DeliveryStageRow[];
      cancellationReasons?: CancellationReasonRow[];
    }>("/admin/stats")
      .then((response) => {
        setOverview(response.data.overview);
        setMonthly(response.data.monthly);
        setStages(response.data.deliveryStages ?? []);
        setReasons(response.data.cancellationReasons ?? []);
      })
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} />;
  if (!overview) return null;

  const maxReason = Math.max(1, ...reasons.map((row) => row.count));

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Platform impact")}
        description={t("Food rescued, requests matched and who is active.")}
      />

      <SectionCard title={t("Food rescued")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("Kg rescued")}
            value={formatNumber(overview.kgRescued)}
            hint={t("about {count} meals", {
              count: formatNumber(overview.mealsRescued),
            })}
          />
          <StatCard
            label={t("Completed donations")}
            value={formatNumber(overview.completedDonations)}
            hint={t("{count} created", {
              count: formatNumber(overview.totalDonations),
            })}
          />
          <StatCard
            label={t("Active donations")}
            value={formatNumber(overview.activeDonations)}
            hint={t("available for matching now")}
          />
          <StatCard
            label={t("Avg kg / donation")}
            value={overview.avgKgPerDonation}
            hint={t("completed only")}
          />
        </div>
      </SectionCard>

      <SectionCard title={t("Delivery")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            label={t("Match rate")}
            value={`${overview.matchRate}%`}
            hint={t("{delivered} of {total} requests delivered", {
              delivered: formatNumber(overview.deliveredRequests),
              total: formatNumber(overview.totalRequests),
            })}
          />
          <StatCard
            label={t("Pending requests")}
            value={formatNumber(overview.pendingRequests)}
            hint={t("{count} total", {
              count: formatNumber(overview.totalRequests),
            })}
          />
          <StatCard
            label={t("Scheduled pickups")}
            value={formatNumber(overview.scheduledPickups ?? 0)}
            hint={t("agreed pickup times not collected yet")}
          />
          <StatCard
            label={t("Overdue pickups")}
            value={formatNumber(overview.overduePickups ?? 0)}
            hint={t("pickup time passed, food not collected")}
          />
          <StatCard
            label={t("Delivered without proof")}
            value={formatNumber(overview.proofMissing ?? 0)}
            hint={t("delivered requests with no proof photo")}
          />
          <StatCard
            label={t("Cancellations")}
            value={formatNumber(
              (overview.cancelledRequests ?? 0) +
                (overview.cancelledDonations ?? 0),
            )}
            hint={t("{requests} requests and {donations} donations", {
              requests: formatNumber(overview.cancelledRequests ?? 0),
              donations: formatNumber(overview.cancelledDonations ?? 0),
            })}
          />
        </div>
      </SectionCard>

      <SectionCard title={t("Community")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("Donors")}
            value={formatNumber(overview.totalDonors)}
          />
          <StatCard
            label={t("Charities")}
            value={formatNumber(overview.totalCharities)}
            hint={t("{count} waiting for approval", {
              count: formatNumber(overview.pendingCharities),
            })}
          />
          <StatCard
            label={t("Need profiles")}
            value={formatNumber(overview.needProfiles ?? 0)}
            hint={t("charities with an active need profile")}
          />
          <StatCard
            label={t("Average rating")}
            value={overview.avgRating ? overview.avgRating.toFixed(1) : "-"}
            hint={t("{count} rated deliveries", {
              count: formatNumber(overview.ratedDeliveries ?? 0),
            })}
          />
        </div>

        <p className="mt-3 text-xs text-ink-500">
          {t("{count} audit events recorded", {
            count: formatNumber(overview.auditEvents ?? 0),
          })}
        </p>
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-2">
        {stages.length > 0 ? (
          <SectionCard title={t("Delivery stages")}>
            <ul className="space-y-2">
              {stages.map((stage) => (
                <li
                  key={stage.status}
                  className="flex items-center justify-between gap-3 rounded-lg bg-ink-50 px-3 py-2 text-sm"
                >
                  <span className="text-ink-700">{t(stage.status)}</span>
                  <strong className="text-ink-900">
                    {formatNumber(stage.count)}
                  </strong>
                </li>
              ))}
            </ul>
          </SectionCard>
        ) : null}

        <SectionCard title={t("Top cancellation reasons")}>
          {reasons.length === 0 ? (
            <p className="text-sm text-ink-500">
              {t("No cancellations recorded yet.")}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {reasons.map((row) => (
                <li key={row.code ?? row.reason}>
                  <div className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 text-ink-700">
                      {t(reasonLabel[row.code] ?? "Other reasons")}
                      {row.code === "OTHER" && row.sample ? (
                        <span className="mt-0.5 block truncate text-xs text-ink-500">
                          &quot;{row.sample}&quot;
                        </span>
                      ) : null}
                    </span>
                    <strong className="shrink-0 text-ink-900">
                      {formatNumber(row.count)}
                    </strong>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{
                        width: `${Math.round((row.count / maxReason) * 100)}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title={t("Kg rescued per month")}>
        {monthly.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-500">
            {t("No completed donations yet.")}
          </p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  fontSize={12}
                  tickFormatter={(value: string) => monthLabel(value, lang)}
                />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="kg" fill="#0F7355" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SectionCard>
    </div>
  );
};
