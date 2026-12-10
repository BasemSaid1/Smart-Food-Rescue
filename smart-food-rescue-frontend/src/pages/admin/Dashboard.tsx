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
import { ErrorBox, Spinner } from "../../components/Spinner";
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
  <div className="card">
    <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
    {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
  </div>
);

const EN_KEYS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("Platform impact")}</h1>
        <p className="text-sm text-slate-500">
          {t("Food rescued, requests matched and who is active.")}
        </p>
      </div>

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
      </div>

      {/* أرقام التوصيل الجديدة: مواعيد، متأخرات، إثبات استلام ناقص، إلغاءات */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("Need profiles")}
          value={formatNumber(overview.needProfiles ?? 0)}
          hint={t("charities with an active need profile")}
        />
        <StatCard
          label={t("Audit events")}
          value={formatNumber(overview.auditEvents ?? 0)}
          hint={t("recorded sensitive actions")}
        />
        <StatCard
          label={t("Average rating")}
          value={overview.avgRating ? overview.avgRating.toFixed(1) : "-"}
          hint={t("{count} rated deliveries", {
            count: formatNumber(overview.ratedDeliveries ?? 0),
          })}
        />
        <StatCard
          label={t("Active donations")}
          value={formatNumber(overview.activeDonations)}
          hint={t("available for matching now")}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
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
          label={t("Avg kg / donation")}
          value={overview.avgKgPerDonation}
          hint={t("completed only")}
        />
      </div>

      {/* توزيع الطلبات على مراحل التتبع */}
      {stages.length > 0 ? (
        <div className="card">
          <p className="mb-3 font-medium">{t("Delivery stages")}</p>
          <div className="flex flex-wrap gap-2">
            {stages.map((stage) => (
              <span
                key={stage.status}
                className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700"
              >
                {t(stage.status)}: <strong>{formatNumber(stage.count)}</strong>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* أكثر أسباب الإلغاء تكرارا */}
      {reasons.length > 0 ? (
        <div className="card">
          <p className="mb-3 font-medium">{t("Top cancellation reasons")}</p>
          <ul className="space-y-2 text-sm">
            {reasons.map((row) => (
              <li
                key={row.code ?? row.reason}
                className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate">
                    {t(reasonLabel[row.code] ?? "Other reasons")}
                  </span>
                  {row.code === "OTHER" && row.sample ? (
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      &quot;{row.sample}&quot;
                    </span>
                  ) : null}
                </span>
                <strong className="shrink-0">{formatNumber(row.count)}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="card">
        <p className="mb-4 font-medium">{t("Kg rescued per month")}</p>
        {monthly.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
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
      </div>
    </div>
  );
};
