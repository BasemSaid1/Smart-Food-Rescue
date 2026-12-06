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
import type { MonthlyPoint, StatsOverview } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";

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

export const AdminDashboard = () => {
  const [overview, setOverview] = useState<StatsOverview | null>(null);
  const [monthly, setMonthly] = useState<MonthlyPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ overview: StatsOverview; monthly: MonthlyPoint[] }>("/admin/stats")
      .then((response) => {
        setOverview(response.data.overview);
        setMonthly(response.data.monthly);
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
        <h1 className="text-xl font-semibold">Platform impact</h1>
        <p className="text-sm text-slate-500">
          Food rescued, requests matched and who is active.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Kg rescued"
          value={overview.kgRescued}
          hint={`about ${overview.mealsRescued} meals`}
        />
        <StatCard
          label="Completed donations"
          value={overview.completedDonations}
          hint={`${overview.totalDonations} created`}
        />
        <StatCard
          label="Match rate"
          value={`${overview.matchRate}%`}
          hint={`${overview.deliveredRequests} of ${overview.totalRequests} requests delivered`}
        />
        <StatCard
          label="Pending requests"
          value={overview.pendingRequests}
          hint={`${overview.totalRequests} total`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Donors" value={overview.totalDonors} />
        <StatCard
          label="Charities"
          value={overview.totalCharities}
          hint={`${overview.pendingCharities} waiting for approval`}
        />
        <StatCard
          label="Avg kg / donation"
          value={overview.avgKgPerDonation}
          hint="completed only"
        />
      </div>

      <div className="card">
        <p className="mb-4 font-medium">Kg rescued per month</p>
        {monthly.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No completed donations yet.
          </p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="kg" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
