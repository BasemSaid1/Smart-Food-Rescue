import { useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { Donation } from "../../types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
} from "../../components/ui";
import { StatusBadge } from "../../components/StatusBadge";
import { formatDate, personName } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

const STATUSES = [
  "Available",
  "Reserved",
  "Completed",
  "Expired",
  "Cancelled",
];

export const AdminDonations = () => {
  const { t } = useI18n();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "50" });
    if (status) params.set("status", status);

    api<{ donations: Donation[] }>(`/admin/donations?${params.toString()}`)
      .then((response) => setDonations(response.data.donations))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Donations")}
        description={t("Every donation on the platform.")}
        actions={
          <div>
            <label className="label" htmlFor="admin-donation-status">
              {t("Status")}
            </label>
            <select
              id="admin-donation-status"
              className="input w-48"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">{t("All statuses")}</option>
              {STATUSES.map((option) => (
                <option key={option} value={option}>
                  {t(option)}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <SkeletonList rows={2} /> : null}

      {!loading && donations.length === 0 ? (
        <EmptyState
          title={t("No donations with this status")}
          hint={t("Pick another status to see donations.")}
        />
      ) : null}

      {!loading && donations.length > 0 ? (
        <SectionCard>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-start text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-3 py-2 text-start">{t("Title")}</th>
                  <th className="px-3 py-2 text-start">{t("Donor")}</th>
                  <th className="px-3 py-2 text-start">{t("Kg")}</th>
                  <th className="px-3 py-2 text-start">{t("Status")}</th>
                  <th className="px-3 py-2 text-start">{t("Created")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {donations.map((donation) => (
                  <tr key={donation._id}>
                    <td className="px-3 py-3 font-medium text-ink-900">
                      {donation.title}
                    </td>
                    <td className="px-3 py-3 text-ink-600">
                      {personName(
                        typeof donation.createdBy === "object"
                          ? donation.createdBy
                          : undefined,
                      )}
                    </td>
                    <td className="px-3 py-3 text-ink-600">
                      {donation.quantityKg}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={donation.status} />
                    </td>
                    <td className="px-3 py-3 text-ink-600">
                      {formatDate(donation.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
};
