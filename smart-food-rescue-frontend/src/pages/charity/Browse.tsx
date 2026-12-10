import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { Donation } from "../../types";
import { CATEGORIES, STORAGE_TYPES } from "../../types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
} from "../../components/ui";
import { distanceLabel, timeLeft } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

const EMPTY_FILTERS = {
  q: "",
  category: "",
  storageType: "",
  radiusKm: 20,
};

export const CharityBrowse = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    ...EMPTY_FILTERS,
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

  const filtersActive =
    Boolean(filters.q) ||
    Boolean(filters.category) ||
    Boolean(filters.storageType);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Available food")}
        description={t("{count} donations ready to collect", {
          count: donations.length,
        })}
        actions={
          <Link to="/charity/recommendations" className="btn-ghost">
            {t("AI Picks")}
          </Link>
        }
      />

      {user && !user.location ? (
        <div className="rounded-lg border border-warn-100 bg-warn-50 px-4 py-3 text-sm text-warn-700">
          <p className="font-medium">
            {t("Your charity has no location saved, so distances are hidden.")}
          </p>
          <p className="mt-1 text-xs">
            {t(
              "Add it once and every donation will show how far it is from you.",
            )}
          </p>
          <Link
            to="/profile"
            className="mt-2 inline-block text-xs font-medium underline"
          >
            {t("Set your location")}
          </Link>
        </div>
      ) : null}

      <SectionCard title={t("Filter")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="browse-search">
              {t("Search")}
            </label>
            <input
              id="browse-search"
              className="input"
              placeholder={t("bread, rice...")}
              value={filters.q}
              onChange={(event) =>
                setFilters((current) => ({ ...current, q: event.target.value }))
              }
            />
          </div>
          <div>
            <label className="label" htmlFor="browse-category">
              {t("Category")}
            </label>
            <select
              id="browse-category"
              className="input"
              value={filters.category}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  category: event.target.value,
                }))
              }
            >
              <option value="">{t("All")}</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(category)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="browse-storage">
              {t("Storage")}
            </label>
            <select
              id="browse-storage"
              className="input"
              value={filters.storageType}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  storageType: event.target.value,
                }))
              }
            >
              <option value="">{t("All")}</option>
              {STORAGE_TYPES.map((storage) => (
                <option key={storage} value={storage}>
                  {t(storage)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="browse-radius">
              {t("Radius (km)")}
            </label>
            <input
              id="browse-radius"
              type="number"
              min="1"
              className="input"
              value={filters.radiusKm}
              disabled={!filters.useLocation}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  radiusKm: Number(event.target.value),
                }))
              }
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={filters.useLocation}
              disabled={!user?.location}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  useLocation: event.target.checked,
                }))
              }
            />
            {t("Near my location")}
          </label>

          {filtersActive ? (
            <button
              type="button"
              className="text-xs font-medium text-brand-700 hover:underline"
              onClick={() =>
                setFilters((current) => ({ ...current, ...EMPTY_FILTERS }))
              }
            >
              {t("Clear filters")}
            </button>
          ) : null}
        </div>
      </SectionCard>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <SkeletonList rows={3} /> : null}

      {!loading && donations.length === 0 ? (
        <EmptyState
          title={t("No matching donations")}
          hint={t("Try a wider radius or clear the filters.")}
          action={
            filtersActive ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() =>
                  setFilters((current) => ({ ...current, ...EMPTY_FILTERS }))
                }
              >
                {t("Clear filters")}
              </button>
            ) : null
          }
        />
      ) : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {donations.map((donation) => {
          const away = distanceLabel(donation.distanceKm);

          return (
            <Link
              key={donation._id}
              to={`/charity/donations/${donation._id}`}
              className="card flex flex-col transition hover:border-brand-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 font-medium text-ink-900">
                  {donation.title}
                </p>
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                  {donation.quantityKg} {t("kg")}
                </span>
              </div>

              <p className="mt-1 text-sm text-ink-500">{t(donation.category)}</p>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="chip">{timeLeft(donation.expiresAt)}</span>
                {away ? <span className="chip">{away}</span> : null}
                <span className="chip">
                  {t(donation.storageType)} {t("storage")}
                </span>
              </div>

              <p className="mt-2 line-clamp-1 text-xs text-ink-500">
                {donation.pickupAddress}
              </p>

              {donation.eligibility && !donation.eligibility.eligible ? (
                <p className="mt-2 rounded bg-warn-50 px-2 py-1 text-xs text-warn-700">
                  {t("Not matchable")}: {donation.eligibility.reasons.join(", ")}
                </p>
              ) : null}

              <span className="mt-3 block border-t border-ink-100 pt-2 text-xs font-medium text-brand-700">
                {t("View and request")} →
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
