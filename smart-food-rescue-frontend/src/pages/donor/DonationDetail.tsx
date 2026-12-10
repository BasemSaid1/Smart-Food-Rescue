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
import { CancelDialog } from "../../components/CancelDialog";
import { useI18n } from "../../lib/i18n";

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
  // إلغاء التبرع بسبب: بيتسجل في سجل الإدارة
  const [cancelling, setCancelling] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const { t } = useI18n();

  const cancelDonation = async (reason: string) => {
    if (!donationId) return;
    setCancelBusy(true);
    setError("");
    try {
      await api(`/donations/${donationId}/cancel`, {
        method: "PATCH",
        body: { reason },
      });
      setCancelling(false);
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setCancelBusy(false);
    }
  };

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
  if (!donation)
    return <ErrorBox message={error || t("Donation not found")} />;

  return (
    <div className="space-y-6">
      <Link to="/donor" className="text-sm text-brand-700 hover:underline">
        {t("Back to my donations")}
      </Link>

      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{donation.title}</h1>
            <p className="text-sm text-slate-500">
              {donation.quantityKg} {t("kg")} - {t(donation.category)} -{" "}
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
            <dt className="text-slate-500">{t("Pickup")}</dt>
            <dd>{donation.pickupAddress}</dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("Prepared")}</dt>
            <dd>
              {formatDateTime(donation.preparedAt)} ({t(donation.storageType)})
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("Available from")}</dt>
            <dd>{formatDateTime(donation.availableFrom)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("Expires")}</dt>
            <dd>{formatDateTime(donation.expiresAt)}</dd>
          </div>
        </dl>

        <p className="mt-3 text-xs text-slate-500">
          {t("Category")} {t(donation.category)} (
          {donation.categorySource === "Gemini"
            ? t("suggested by Gemini, confirmed by you")
            : t("set by you")}
          )
          {donation.tags?.length
            ? ` - ${t("tags")}: ${donation.tags.join(", ")}`
            : ""}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {t(
            "Storage limits are educational estimates, not a food safety certificate.",
          )}
        </p>

        {donation.status === "Available" ? (
          <button
            type="button"
            className="btn-ghost mt-4"
            onClick={() => setCancelling(true)}
          >
            {t("Cancel donation")}
          </button>
        ) : null}

        {donation.status === "Cancelled" && donation.cancellationReason ? (
          <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
            {t("Cancellation reason")}: {donation.cancellationReason}
          </p>
        ) : null}
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-medium">{t("AI match")}</p>
            <p className="text-sm text-slate-500">
              {t("Rank nearby charities for this donation.")}
            </p>
          </div>
          <button
            className="btn-primary"
            onClick={() => void analyse()}
            disabled={aiLoading}
          >
            {aiLoading ? t("Analysing...") : t("Find best charities")}
          </button>
        </div>

        {error ? <ErrorBox message={error} /> : null}

        {recommendations.length > 0 ? (
          <>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {t("source")}: {source === "gemini" ? "Gemini" : t("built-in rules")}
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
                    {item.reasons && item.reasons.length > 1 ? (
                      <ul className="mt-1 list-inside list-disc text-[11px] text-slate-500">
                        {item.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    ) : null}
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
            <p className="font-medium">
              {t("Removed by the eligibility filter")}
            </p>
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

      {cancelling ? (
        <CancelDialog
          title={t("Cancel donation")}
          busy={cancelBusy}
          onCancel={() => setCancelling(false)}
          onConfirm={(reason) => void cancelDonation(reason)}
        />
      ) : null}
    </div>
  );
};
