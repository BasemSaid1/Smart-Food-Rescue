import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { timeLeft } from "../../lib/format";

export const DonorDashboard = () => {
  const [donations, setDonations] = useState<Donation[]>([]);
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
    (donation) => donation.status === "Available" || donation.status === "Reserved",
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">My donations</h1>
          <p className="text-sm text-slate-500">
            Track what you shared and what got rescued.
          </p>
        </div>
        <Link to="/donor/new" className="btn-primary">
          New donation
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Donations
          </p>
          <p className="mt-1 text-2xl font-semibold">{donations.length}</p>
        </div>
        <div className="card">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Active now
          </p>
          <p className="mt-1 text-2xl font-semibold">{active.length}</p>
        </div>
        <div className="card">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Kg rescued
          </p>
          <p className="mt-1 text-2xl font-semibold">{totalKg}</p>
          <p className="text-xs text-slate-500">
            about {Math.round(totalKg * 2.5)} meals
          </p>
        </div>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && donations.length === 0 ? (
        <EmptyState
          title="No donations yet"
          hint="Add your first surplus food donation and nearby charities can request it."
        />
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {donations.map((donation) => (
          <Link
            key={donation._id}
            to={`/donor/donations/${donation._id}`}
            className="card transition hover:border-brand-300"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{donation.title}</p>
                <p className="text-sm text-slate-500">
                  {donation.quantityKg} kg - {donation.category}
                </p>
              </div>
              <StatusBadge status={donation.status} />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              {donation.pickupAddress} - {timeLeft(donation.expiresAt)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
};
