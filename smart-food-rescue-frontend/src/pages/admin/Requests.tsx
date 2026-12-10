import { useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, User } from "../../types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
} from "../../components/ui";
import { StatusBadge } from "../../components/StatusBadge";
import { formatDateTime, personName } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

const STATUSES = [
  "Pending",
  "Accepted",
  "Rejected",
  "PickedUp",
  "Delivered",
  "Cancelled",
];

export const AdminRequests = () => {
  const { t } = useI18n();
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "50" });
    if (status) params.set("status", status);

    api<{ requests: FoodRequest[] }>(`/admin/requests?${params.toString()}`)
      .then((response) => setRequests(response.data.requests))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Requests")}
        description={t("The full request lifecycle across the platform.")}
        actions={
          <div>
            <label className="label" htmlFor="admin-request-status">
              {t("Status")}
            </label>
            <select
              id="admin-request-status"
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

      {!loading && requests.length === 0 ? (
        <EmptyState
          title={t("No requests with this status")}
          hint={t("Pick another status to see requests.")}
        />
      ) : null}

      {!loading && requests.length > 0 ? (
        <SectionCard>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-start text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-3 py-2 text-start">{t("Donation")}</th>
                  <th className="px-3 py-2 text-start">{t("Charity")}</th>
                  <th className="px-3 py-2 text-start">{t("Status")}</th>
                  <th className="px-3 py-2 text-start">{t("Created")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {requests.map((request) => {
                  const donation = request.donationId as Donation;
                  const charity = request.charityId as User;

                  return (
                    <tr key={request._id}>
                      <td className="px-3 py-3 font-medium text-ink-900">
                        {donation?.title ?? "-"}
                      </td>
                      <td className="px-3 py-3 text-ink-600">
                        {personName(charity)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={request.status} />
                      </td>
                      <td className="px-3 py-3 text-ink-600">
                        {formatDateTime(request.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
};
