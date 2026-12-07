import { useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { Donation } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { formatDate, personName } from "../../lib/format";

export const AdminDonations = () => {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (status) params.set("status", status);

    api<{ donations: Donation[] }>(`/admin/donations?${params.toString()}`)
      .then((response) => setDonations(response.data.donations))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Donations</h1>
          <p className="text-sm text-slate-500">Every donation on the platform.</p>
        </div>
        <select
          className="input w-48"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          {["Available", "Reserved", "Completed", "Expired", "Cancelled"].map(
            (option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ),
          )}
        </select>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Donor</th>
              <th className="px-4 py-3">Kg</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {donations.map((donation) => (
              <tr key={donation._id}>
                <td className="px-4 py-3">{donation.title}</td>
                <td className="px-4 py-3">
                  {personName(
                    typeof donation.createdBy === "object"
                      ? donation.createdBy
                      : undefined,
                  )}
                </td>
                <td className="px-4 py-3">{donation.quantityKg}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={donation.status} />
                </td>
                <td className="px-4 py-3">{formatDate(donation.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
