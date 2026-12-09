import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type {
  Donation,
  FoodCategory,
  RankedItem,
  RejectedItem,
} from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { DonationImages } from "../../components/DonationImages";
import { formatDateTime, timeLeft } from "../../lib/format";

export const DonorDonationDetail = () => {
  const { donationId } = useParams();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [recommendations, setRecommendations] = useState<RankedItem[]>([]);
  const [source, setSource] = useState<"rules" | "gemini">("rules");
  const [rejected, setRejected] = useState<RejectedItem[]>([]);
  const [classification, setClassification] = useState<{
    category: FoodCategory | null;
    tags: string[];
    source: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!donationId) return;
    setLoading(true);
    try {
      const response = await api<{ donation: Donation }>(
        `/donations/${donationId}`,
      );
      setDonation(response.data.donation);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [donationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const analyse = async () => {
    if (!donationId) return;
    setAiLoading(true);
    setError("");
    try {
      const response = await api<{
        source: "rules" | "gemini";
        items: RankedItem[];
        rejected: RejectedItem[];
        donationCategory: {
          category: FoodCategory | null;
          tags: string[];
          source: string;
        };
      }>("/ai/recommendations", {
        method: "POST",
        body: { donationId },
      });
      setRecommendations(response.data.items);
      setRejected(response.data.rejected ?? []);
      setClassification(response.data.donationCategory ?? null);
      setSource(response.data.source);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) return <Spinner />;
  if (!donation) return <ErrorBox message={error || "Donation not found"} />;

  return (
    <div className="space-y-6">
      <Link to="/donor" className="text-sm text-brand-700 hover:underline">
        Back to my donations
      </Link>

      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{donation.title}</h1>
            <p className="text-sm text-slate-500">
              {donation.quantityKg} kg - {donation.category} -{" "}
              {timeLeft(donation.expiresAt)}
            </p>
          </div>
          <StatusBadge status={donation.status} />
        </div>

        {donation.description ? (
          <p className="mt-3 text-sm text-slate-600">{donation.description}</p>
        ) : null}

        <DonationImages images={donation.images} />

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-slate-500">Pickup</dt>
            <dd>{donation.pickupAddress}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Prepared</dt>
            <dd>
              {formatDateTime(donation.preparedAt)} ({donation.storageType})
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Available from</dt>
            <dd>{formatDateTime(donation.availableFrom)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Expires</dt>
            <dd>{formatDateTime(donation.expiresAt)}</dd>
          </div>
        </dl>

        <p className="mt-3 text-xs text-slate-500">
          Category {donation.category} (
          {donation.categorySource === "Gemini"
            ? "suggested by Gemini, confirmed by you"
            : "set by you"}
          )
          {donation.tags?.length ? ` - tags: ${donation.tags.join(", ")}` : ""}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Storage limits are educational estimates, not a food safety certificate.
        </p>
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-medium">AI match</p>
            <p className="text-sm text-slate-500">
              Rank nearby charities for this donation.
            </p>
          </div>
          <button
            className="btn-primary"
            onClick={() => void analyse()}
            disabled={aiLoading}
          >
            {aiLoading ? "Analysing..." : "Find best charities"}
          </button>
        </div>

        {error ? <ErrorBox message={error} /> : null}

        {recommendations.length > 0 ? (
          <>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              source: {source === "gemini" ? "Gemini" : "built-in rules"}
            </p>
            {classification?.category ? (
              <p className="text-xs text-slate-500">
                Gemini read the description as {classification.category}
                {classification.tags.length
                  ? ` (${classification.tags.join(", ")})`
                  : ""}
                .
              </p>
            ) : null}
            <ol className="space-y-2">
              {recommendations.map((item, index) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {index + 1}. {item.name}
                    </p>
                    <p className="text-xs text-slate-500">{item.reason}</p>
                  </div>
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                    {item.score}
                  </span>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {rejected.length > 0 ? (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <p className="font-medium">Removed by the eligibility filter</p>
            <ul className="mt-1 space-y-0.5">
              {rejected.map((item) => (
                <li key={item.id}>
                  {item.name}: {item.reasons.join(", ")}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
};
