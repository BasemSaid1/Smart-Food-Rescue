import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, RankedItem } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { timeLeft } from "../../lib/format";

export const Recommendations = () => {
  const [items, setItems] = useState<RankedItem[]>([]);
  const [source, setSource] = useState<"rules" | "gemini">("rules");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api<{ source: "rules" | "gemini"; items: RankedItem[] }>(
        "/ai/donations",
      );
      setItems(response.data.items);
      setSource(response.data.source);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">AI picks for you</h1>
          <p className="text-sm text-slate-500">
            Ranked by distance, urgency and your capacity.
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
                      {donation.quantityKg} kg - {timeLeft(donation.expiresAt)}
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
    </div>
  );
};
