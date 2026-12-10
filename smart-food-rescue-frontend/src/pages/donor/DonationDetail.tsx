import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type {
  Donation,
  FoodCategory,
  FoodRequest,
  RankedItem,
  RejectedItem,
  User,
} from "../../types";
import {
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
  Spinner,
} from "../../components/ui";
import { StatusBadge } from "../../components/StatusBadge";
import { DonationImages } from "../../components/DonationImages";
import {
  distanceLabel,
  formatDateTime,
  personName,
  timeLeft,
} from "../../lib/format";
import { CancelDialog } from "../../components/CancelDialog";
import { RequestChat } from "../../components/RequestChat";
import { useI18n } from "../../lib/i18n";

export const DonorDonationDetail = () => {
  const { donationId } = useParams();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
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

  // طلبات الجمعيات على التبرع ده: من نفس قائمة الطلبات الجاية،
  // عشان زرار المحادثة يبقى موجود في تفاصيل التبرع نفسه
  useEffect(() => {
    api<{ requests: FoodRequest[] }>("/requests/incoming?limit=50")
      .then((response) => setRequests(response.data.requests))
      .catch(() => setRequests([]));
  }, []);

  const donationRequests = useMemo(
    () =>
      requests.filter((request) => {
        const donationRef = request.donationId;
        const id =
          typeof donationRef === "string" ? donationRef : donationRef?._id;
        return id === donationId;
      }),
    [requests, donationId],
  );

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
  if (!donation) return <ErrorBox message={error || t("Donation not found")} />;

  return (
    <div className="space-y-5">
      <Link to="/donor" className="text-sm text-brand-700 hover:underline">
        ← {t("Back to my donations")}
      </Link>

      <PageHeader
        title={donation.title}
        description={`${donation.quantityKg} ${t("kg")} · ${t(
          donation.category,
        )} · ${timeLeft(donation.expiresAt)}`}
        actions={
          <>
            <StatusBadge status={donation.status} size="md" />
            {donation.status === "Available" ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setCancelling(true)}
              >
                {t("Cancel donation")}
              </button>
            ) : null}
          </>
        }
      />

      {error ? <ErrorBox message={error} /> : null}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          <SectionCard title={t("Donation details")}>
            {donation.description ? (
              <p className="text-sm leading-relaxed text-ink-600">
                {donation.description}
              </p>
            ) : null}

            <DonationImages images={donation.images} />

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-500">{t("Pickup")}</dt>
                <dd className="mt-0.5 font-medium text-ink-800">
                  {donation.pickupAddress}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{t("Prepared")}</dt>
                <dd className="mt-0.5 text-ink-800">
                  {formatDateTime(donation.preparedAt)} (
                  {t(donation.storageType)})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{t("Available from")}</dt>
                <dd className="mt-0.5 text-ink-800">
                  {formatDateTime(donation.availableFrom)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{t("Expires")}</dt>
                <dd className="mt-0.5 text-ink-800">
                  {formatDateTime(donation.expiresAt)}
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-xs text-ink-500">
              {t("Category")} {t(donation.category)} (
              {donation.categorySource === "Gemini"
                ? t("suggested by Gemini, confirmed by you")
                : t("set by you")}
              )
              {donation.tags?.length
                ? ` · ${t("tags")}: ${donation.tags.join(", ")}`
                : ""}
            </p>
            <p className="mt-1 text-[11px] text-ink-400">
              {t(
                "Storage limits are educational estimates, not a food safety certificate.",
              )}
            </p>

            {donation.status === "Cancelled" &&
            donation.cancellationReason ? (
              <p className="mt-3 rounded-lg bg-ink-100 px-3 py-2 text-xs text-ink-700">
                {t("Cancellation reason")}: {donation.cancellationReason}
              </p>
            ) : null}
          </SectionCard>

          {/* الطلبات على التبرع ده + المحادثة */}
          <SectionCard
            title={t("Requests on this donation")}
            description={t(
              "Every charity that asked for this food, and your conversation with them.",
            )}
            actions={
              <Link to="/donor/requests" className="btn-ghost btn-sm">
                {t("Incoming Requests")}
              </Link>
            }
          >
            {donationRequests.length === 0 ? (
              <p className="text-sm text-ink-500">
                {t("No requests on this donation yet")}
              </p>
            ) : (
              <ul className="space-y-2">
                {donationRequests.map((request) => {
                  const charity = request.charityId as User;
                  const away = distanceLabel(request.distanceKm);

                  return (
                    <li
                      key={request._id}
                      className="rounded-lg border border-ink-200 px-3 py-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink-900">
                            {personName(charity)}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                            <StatusBadge status={request.status} />
                            {away ? <span className="chip">{away}</span> : null}
                          </p>
                        </div>

                        <RequestChat
                          requestId={request._id}
                          otherName={personName(charity)}
                          otherRole="Charity"
                          unread={request.unreadMessages ?? 0}
                          canSend={
                            request.status === "Pending" ||
                            request.status === "Accepted" ||
                            request.status === "PickedUp"
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard
            title={t("AI match")}
            description={t("Rank nearby charities for this donation.")}
            actions={
              <button
                className="btn-primary btn-sm"
                onClick={() => void analyse()}
                disabled={aiLoading}
              >
                {aiLoading ? t("Analysing...") : t("Find best charities")}
              </button>
            }
          >
            {recommendations.length === 0 ? (
              <p className="text-sm text-ink-500">
                {t(
                  "Run the match to see which charities fit this donation best.",
                )}
              </p>
            ) : (
              <>
                <p className="text-xs text-ink-500">
                  {t("source")}:{" "}
                  {source === "gemini" ? "Gemini" : t("built-in rules")}
                </p>

                {classification?.category ? (
                  <p className="mt-1 text-xs text-ink-500">
                    {t("Gemini read the description as {category}.", {
                      category: t(classification.category),
                    })}
                    {classification.tags.length
                      ? ` (${classification.tags.join(", ")})`
                      : ""}
                  </p>
                ) : null}

                <ol className="mt-3 space-y-2">
                  {recommendations.map((item, index) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-ink-200 px-3 py-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-ink-900">
                          {index + 1}. {item.name}
                        </p>
                        <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                          {item.score}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-500">{item.reason}</p>
                      {item.reasons && item.reasons.length > 1 ? (
                        <ul className="mt-1 list-inside list-disc text-[11px] text-ink-500">
                          {item.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </>
            )}

            {rejected.length > 0 ? (
              <div className="mt-3 rounded-lg bg-warn-50 px-3 py-2 text-xs text-warn-700">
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
          </SectionCard>
        </div>
      </div>

      {aiLoading ? <SkeletonList rows={2} /> : null}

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
