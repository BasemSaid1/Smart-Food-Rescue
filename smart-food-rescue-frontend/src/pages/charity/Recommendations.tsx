import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, RankedItem, RejectedItem } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { distanceLabel, timeLeft } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { useI18n } from "../../lib/i18n";

// نفس أوزان الباك إند: مسافة + احتياج + سعة + استعجال + نوع + سجل الالتزام
const WEIGHTS = {
  distance: 30,
  need: 15,
  capacity: 15,
  urgency: 10,
  category: 15,
  reliability: 15,
};

export const Recommendations = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const [items, setItems] = useState<RankedItem[]>([]);
  const [rejected, setRejected] = useState<RejectedItem[]>([]);
  const [source, setSource] = useState<"rules" | "gemini">("rules");
  const [needsLocation, setNeedsLocation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNeedsLocation(false);

    if (user && user.verificationStatus !== "Approved") {
      setError(t("AI picks unlock after the admin approves your charity account."));
      setLoading(false);
      return;
    }

    try {
      const response = await api<{
        source: "rules" | "gemini";
        items: RankedItem[];
        rejected: RejectedItem[];
        needsLocation?: boolean;
      }>("/ai/donations");
      setItems(response.data.items);
      setRejected(response.data.rejected ?? []);
      setSource(response.data.source);
      setNeedsLocation(Boolean(response.data.needsLocation));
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
          <h1 className="text-xl font-semibold">{t("AI picks for you")}</h1>
          <p className="text-sm text-slate-500">
            {t(
              "Every available donation that your charity is allowed to take, ordered by how good a fit it is for you.",
            )}
          </p>
        </div>
        <button className="btn-ghost" onClick={() => void load()}>
          {t("Refresh")}
        </button>
      </div>

      <div className="card space-y-2">
        <p className="text-sm font-medium">{t("How this list is built")}</p>
        <ol className="list-decimal space-y-1 ps-5 text-sm text-slate-600">
          <li>
            <span className="font-medium">{t("Filter first.")}</span>{" "}
            {t(
              "Expired donations, donations outside the safe storage window, and categories you do not accept are removed before anything is scored.",
            )}
          </li>
          <li>
            <span className="font-medium">
              {t("Then score out of 100.")}
            </span>{" "}
            {t(
              "Each donation gets points for distance ({distance}), your need profile ({need}), your capacity ({capacity}), how soon it expires ({urgency}), category match ({category}) and the donor's reliability record ({reliability}).",
              WEIGHTS,
            )}
          </li>
          <li>
            <span className="font-medium">
              {t("Gemini only writes the line.")}
            </span>{" "}
            {t(
              "The ranking and the score are fixed rules, so the order never changes between two runs. Gemini only rewrites the reason line in plain words.",
            )}
          </li>
        </ol>
        <p className="text-xs text-slate-500">
          {t("Current source for the reason line:")}{" "}
          {source === "gemini" ? "Gemini" : t("built-in rules")}.
        </p>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner label="Scoring donations..." /> : null}

      {needsLocation ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="font-medium">
            {t("Your charity has no location saved.")}
          </p>
          <p className="mt-1 text-xs">
            {t(
              "Distance is the biggest part of the score, so nothing can be ranked until we know where your charity is.",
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

      {!loading && !needsLocation && items.length === 0 ? (
        <EmptyState
          title={t("Nothing to rank right now")}
          hint={t(
            "No available donation passes the filter at the moment. Refresh after a donor publishes food.",
          )}
        />
      ) : null}

      <div className="space-y-3">
        {items.map((item, index) => {
          const donation = item.donation as Donation | null | undefined;
          const away = distanceLabel(item.distanceKm);

          return (
            <div key={item.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {index + 1}. {item.name}
                  </p>
                  <p className="text-sm text-slate-500">{item.reason}</p>
                  {item.reasons && item.reasons.length > 0 ? (
                    <ul className="mt-1 list-inside list-disc text-[11px] text-slate-500">
                      {item.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {away ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {away}
                      </span>
                    ) : null}
                    {donation ? (
                      <>
                        <span>
                          {donation.quantityKg} {t("kg")}
                        </span>
                        <span>{timeLeft(donation.expiresAt)}</span>
                        <span>
                          {t(donation.storageType)} {t("storage")}
                        </span>
                        <span className="truncate">
                          {donation.pickupAddress}
                        </span>
                      </>
                    ) : null}
                  </div>

                  {item.breakdown ? (
                    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-500 sm:grid-cols-3 lg:grid-cols-6">
                      <div>
                        <dt className="text-slate-400">{t("Distance")}</dt>
                        <dd>
                          {item.breakdown.distance}/{WEIGHTS.distance}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t("Need")}</dt>
                        <dd>
                          {item.breakdown.need ?? 0}/{WEIGHTS.need}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t("Capacity")}</dt>
                        <dd>
                          {item.breakdown.capacity}/{WEIGHTS.capacity}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t("Urgency")}</dt>
                        <dd>
                          {item.breakdown.urgency}/{WEIGHTS.urgency}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t("Category")}</dt>
                        <dd>
                          {item.breakdown.category}/{WEIGHTS.category}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t("Reliability")}</dt>
                        <dd>
                          {item.breakdown.reliability ?? 0}/{WEIGHTS.reliability}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                    {t("score")} {item.score}
                  </span>
                  <Link
                    to={`/charity/donations/${item.id}`}
                    className="btn-ghost"
                  >
                    {t("Open")}
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {rejected.length > 0 ? (
        <div className="card">
          <p className="font-medium">
            {t("Skipped by the eligibility filter")}
          </p>
          <p className="text-sm text-slate-500">
            {t(
              "These are never ranked: expired, outside the storage estimate, not in your accepted categories, or the donor is not giving them out yet.",
            )}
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
