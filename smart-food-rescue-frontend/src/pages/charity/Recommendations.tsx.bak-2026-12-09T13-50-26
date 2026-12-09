import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, RankedItem, RejectedItem } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { timeLeft } from "../../lib/format";
import { useAuth } from "../../lib/auth";

export const Recommendations = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<RankedItem[]>([]);
  const [rejected, setRejected] = useState<RejectedItem[]>([]);
  const [source, setSource] = useState<"rules" | "gemini">("rules");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    if (user && user.verificationStatus !== "Approved") {
      setError(
        "AI picks unlock after the admin approves your charity account.",
      );
      setLoading(false);
      return;
    }

    try {
      const response = await api<{
        source: "rules" | "gemini";
        items: RankedItem[];
        rejected: RejectedItem[];
      }>("/ai/donations");
      setItems(response.data.items);
      setRejected(response.data.rejected ?? []);
      setSource(response.data.source);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">AI picks for you</h1>
          <p className="text-sm text-slate-500">
            Filtered by eligibility first (expiry, storage window, your accepted
            categories), then scored on distance, capacity, urgency and category.
          </p>
        </div>
        <button className="btn-ghost" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner label="Scoring donations..." /> : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Nothing to rank right now"
          hint="Add your location and capacity to your profile for better matches."
        />
      ) : null}

      {items.length > 0 ? (
        <p className="text-xs uppercase tracking-wide text-slate-400">
          source: {source === "gemini" ? "Gemini" : "built-in rules"}
        </p>
      ) : null}

      <div className="space-y-3">
        {items.map((item, index) => {
          const donation = item.donation as Donation | null | undefined;

          return (
            <div key={item.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {index + 1}. {item.name}
                  </p>
                  <p className="text-sm text-slate-500">{item.reason}</p>
                  {donation ? (
                    <p className="mt-1 text-xs text-slate-500">
                      {donation.quantityKg} kg - {timeLeft(donation.expiresAt)} -{" "}
                      {donation.storageType} storage
                    </p>
                  ) : null}
                  {item.breakdown ? (
                    <p className="mt-1 text-xs text-slate-400">
                      distance {item.breakdown.distance} + capacity{" "}
                      {item.breakdown.capacity} + urgency{" "}
                      {item.breakdown.urgency} + category{" "}
                      {item.breakdown.category}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                    score {item.score}
                  </span>
                  <Link
                    to={`/charity/donations/${item.id}`}
                    className="btn-ghost"
                  >
                    Open
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {rejected.length > 0 ? (
        <div className="card">
          <p className="font-medium">Skipped by the eligibility filter</p>
          <p className="text-sm text-slate-500">
            These are never ranked: expired, outside the storage estimate, or not
            in your accepted categories.
          </p>
          <ul className="mt-3 space-y-1 text-xs text-slate-500">
            {rejected.map((item) => (
              <li key={item.id}>
                {item.name}: {item.reasons.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};
