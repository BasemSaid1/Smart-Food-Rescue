import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, DonationStatus } from "../../types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  SkeletonList,
} from "../../components/ui";
import { StatusBadge } from "../../components/StatusBadge";
import { timeLeft } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

// فلاتر الحالة: بتفلتر اللي اتحمّل بالفعل، من غير أي طلب جديد للسيرفر
const FILTERS: Array<{ key: DonationStatus | "All"; label: string }> = [
  { key: "All", label: "All" },
  { key: "Available", label: "Available" },
  { key: "Reserved", label: "Reserved" },
  { key: "Completed", label: "Completed" },
  { key: "Expired", label: "Expired" },
  { key: "Cancelled", label: "Cancelled" },
];

const Stat = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) => (
  <div className="card">
    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-400">
      {label}
    </p>
    <p className="mt-1 text-2xl font-semibold text-ink-900">{value}</p>
    {hint ? <p className="mt-0.5 text-xs text-ink-500">{hint}</p> : null}
  </div>
);

export const DonorDashboard = () => {
  const { t } = useI18n();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [filter, setFilter] = useState<DonationStatus | "All">("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ donations: Donation[] }>("/donations/my?limit=50")
      .then((response) => setDonations(response.data.donations))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, []);

  const totalKg = donations
    .filter((donation) => donation.status === "Completed")
    .reduce((sum, donation) => sum + donation.quantityKg, 0);

  const active = donations.filter(
    (donation) =>
      donation.status === "Available" || donation.status === "Reserved",
  );

  const visible = useMemo(
    () =>
      filter === "All"
        ? donations
        : donations.filter((donation) => donation.status === filter),
    [donations, filter],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("My Donations")}
        description={t("Track what you shared and what got rescued.")}
        actions={
          <Link to="/donor/new" className="btn-primary">
            {t("New Donation")}
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("Donations")} value={donations.length} />
        <Stat label={t("Active now")} value={active.length} />
        <Stat
          label={t("Kg rescued")}
          value={totalKg}
          hint={t("about {count} meals", { count: Math.round(totalKg * 2.5) })}
        />
      </div>

      {error ? <ErrorBox message={error} /> : null}

      {/* فلاتر الحالة */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((item) => {
          const count =
            item.key === "All"
              ? donations.length
              : donations.filter((donation) => donation.status === item.key)
                  .length;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === item.key
                  ? "bg-ink-900 text-white"
                  : "bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-100"
              }`}
            >
              {t(item.label)} ({count})
            </button>
          );
        })}
      </div>

      {loading ? <SkeletonList rows={3} /> : null}

      {!loading && donations.length === 0 ? (
        <EmptyState
          title={t("No donations yet")}
          hint={t(
            "Add your first surplus food donation and nearby charities can request it.",
          )}
          action={
            <Link to="/donor/new" className="btn-primary">
              {t("New Donation")}
            </Link>
          }
        />
      ) : null}

      {!loading && donations.length > 0 && visible.length === 0 ? (
        <EmptyState
          title={t("Nothing with this status")}
          hint={t("Pick another status to see your donations.")}
        />
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {visible.map((donation) => (
          <Link
            key={donation._id}
            to={`/donor/donations/${donation._id}`}
            className="card transition hover:border-brand-300 hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-900">
                  {donation.title}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                  <span className="chip">
                    {donation.quantityKg} {t("kg")}
                  </span>
                  <span className="chip">{t(donation.category)}</span>
                </p>
              </div>
              <StatusBadge status={donation.status} />
            </div>

            <p className="mt-3 line-clamp-1 text-xs text-ink-500">
              {donation.pickupAddress}
            </p>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink-100 pt-2">
              <span className="text-xs text-ink-500">
                {timeLeft(donation.expiresAt)}
              </span>
              <span className="text-xs font-medium text-brand-700">
                {t("Open details")} →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
