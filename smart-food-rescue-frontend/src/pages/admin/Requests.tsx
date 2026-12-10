import { useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, User } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { formatDateTime, personName } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

export const AdminRequests = () => {
  const { t } = useI18n();
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (status) params.set("status", status);

    api<{ requests: FoodRequest[] }>(`/admin/requests?${params.toString()}`)
      .then((response) => setRequests(response.data.requests))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t("Requests")}</h1>
          <p className="text-sm text-slate-500">
            {t("The full request lifecycle across the platform.")}
          </p>
        </div>
        <select
          className="input w-48"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">{t("All statuses")}</option>
          {[
            "Pending",
            "Accepted",
            "Rejected",
            "PickedUp",
            "Delivered",
            "Cancelled",
          ].map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </select>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-start text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t("Donation")}</th>
              <th className="px-4 py-3">{t("Charity")}</th>
              <th className="px-4 py-3">{t("Status")}</th>
              <th className="px-4 py-3">{t("Created")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map((request) => {
              const donation = request.donationId as Donation;
              const charity = request.charityId as User;

              return (
                <tr key={request._id}>
                  <td className="px-4 py-3">{donation?.title ?? "-"}</td>
                  <td className="px-4 py-3">{personName(charity)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={request.status} />
                  </td>
                  <td className="px-4 py-3">
                    {formatDateTime(request.createdAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
