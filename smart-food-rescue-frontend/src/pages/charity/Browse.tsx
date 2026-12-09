import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { Donation } from "../../types";
import { CATEGORIES, STORAGE_TYPES } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { distanceLabel, timeLeft } from "../../lib/format";

export const CharityBrowse = () => {
  const { user } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    category: "",
    storageType: "",
    radiusKm: 20,
    useLocation: Boolean(user?.location),
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (filters.q) params.set("q", filters.q);
      if (filters.category) params.set("category", filters.category);
      if (filters.storageType) params.set("storageType", filters.storageType);
      if (filters.useLocation && user?.location) {
        params.set("lat", String(user.location.lat));
        params.set("lng", String(user.location.lng));
        params.set("radiusKm", String(filters.radiusKm));
      }

      const response = await api<{ donations: Donation[] }>(
        `/donations?${params.toString()}`,
      );
      setDonations(response.data.donations);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [filters, user?.location]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Available food</h1>
          <p className="text-sm text-slate-500">
            {donations.length} donation{donations.length === 1 ? "" : "s"} ready
            to collect
          </p>
        </div>
        <Link to="/charity/map" className="btn-ghost">
          Map view
        </Link>
      </div>

      <div className="card grid gap-3 sm:grid-cols-5">
        <div>
          <label className="label">Search</label>
          <input
            className="input"
            placeholder="bread, rice..."
            value={filters.q}
            onChange={(event) =>
              setFilters((current) => ({ ...current, q: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="label">Category</label>
          <select
            className="input"
            value={filters.category}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                category: event.target.value,
              }))
            }
          >
            <option value="">All</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Storage</label>
          <select
            className="input"
            value={filters.storageType}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                storageType: event.target.value,
              }))
            }
          >
            <option value="">All</option>
            {STORAGE_TYPES.map((storage) => (
              <option key={storage} value={storage}>
                {storage}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Radius (km)</label>
          <input
            type="number"
            min="1"
            className="input"
            value={filters.radiusKm}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                radiusKm: Number(event.target.value),
              }))
            }
          />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={filters.useLocation}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  useLocation: event.target.checked,
                }))
              }
            />
            Near my location
          </label>
        </div>
      </div>

      {user && !user.location ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="font-medium">
            Your charity has no location saved, so distances are hidden.
          </p>
          <p className="mt-1 text-xs">
            Add it once and every donation will show how far it is from you.
          </p>
          <Link to="/profile" className="mt-2 inline-block text-xs font-medium underline">
            Set your location
          </Link>
        </div>
      ) : null}

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && donations.length === 0 ? (
        <EmptyState
          title="No matching donations"
          hint="Try a wider radius or clear the filters."
        />
      ) : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {donations.map((donation) => (
          <Link
            key={donation._id}
            to={`/charity/donations/${donation._id}`}
            className="card transition hover:border-brand-300"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">{donation.title}</p>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                {donation.quantityKg} kg
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {donation.category} - {donation.pickupAddress}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              {timeLeft(donation.expiresAt)}
              {distanceLabel(donation.distanceKm)
                ? ` - ${distanceLabel(donation.distanceKm)}`
                : ""}
              {` - ${donation.storageType} storage`}
            </p>
            {donation.eligibility && !donation.eligibility.eligible ? (
              <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                Not matchable: {donation.eligibility.reasons.join(", ")}
              </p>
            ) : null}
          </Link>
        ))}
      </div>
    </div>
  );
};
