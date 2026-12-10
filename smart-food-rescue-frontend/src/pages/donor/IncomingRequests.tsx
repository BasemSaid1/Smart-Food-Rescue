import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, RequestStatus, User } from "../../types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
} from "../../components/ui";
import { StatusBadge } from "../../components/StatusBadge";
import { distanceLabel, formatDateTime, personName } from "../../lib/format";
import { TrackingTimeline } from "../../components/TrackingTimeline";
import { PickupPanel } from "../../components/PickupPanel";
import { CancelDialog } from "../../components/CancelDialog";
import { RequestChat } from "../../components/RequestChat";
import { useI18n } from "../../lib/i18n";

const FILTERS: Array<{ key: RequestStatus | "All"; label: string }> = [
  { key: "All", label: "All" },
  { key: "Pending", label: "Pending" },
  { key: "Accepted", label: "Accepted" },
  { key: "PickedUp", label: "PickedUp" },
  { key: "Delivered", label: "Delivered" },
  { key: "Rejected", label: "Rejected" },
  { key: "Cancelled", label: "Cancelled" },
];

// تقييم المتبرع للجمعية بعد التسليم: نجوم من 1 لـ 5 + تعليق اختياري
const RatingForm = ({
  requestId,
  onDone,
}: {
  requestId: string;
  onDone: () => void;
}) => {
  const { t } = useI18n();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await api(`/requests/${requestId}/rate`, {
        method: "PATCH",
        body: { stars, ...(comment.trim() ? { comment: comment.trim() } : {}) },
      });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mt-3 rounded-lg border border-ink-200 bg-ink-50 px-3 py-3"
    >
      <p className="text-sm font-medium text-ink-800">
        {t("How was the pickup with this charity?")}
      </p>
      <p className="text-xs text-ink-500">
        {t("Your rating is what builds the trust score on the Impact page.")}
      </p>

      {error ? <p className="mt-2 text-xs text-danger-600">{error}</p> : null}

      <div className="mt-2 flex flex-wrap items-center gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={t("{count} stars", { count: value })}
            aria-pressed={value <= stars}
            onClick={() => setStars(value)}
            className={`text-2xl leading-none ${
              value <= stars ? "text-warn-600" : "text-ink-300"
            }`}
          >
            ★
          </button>
        ))}
        <span className="ms-2 text-xs text-ink-500">
          {stars > 0 ? `${stars} / 5` : t("Tap to rate")}
        </span>
      </div>

      <textarea
        className="input mt-2 h-16 resize-none"
        placeholder={t("Anything the next donor should know? (optional)")}
        maxLength={300}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />

      <button
        className="btn-primary mt-2"
        type="submit"
        disabled={busy || stars < 1}
      >
        {busy ? t("Sending...") : t("Send rating")}
      </button>
    </form>
  );
};

export const IncomingRequests = () => {
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [filter, setFilter] = useState<RequestStatus | "All">("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // الطلب اللي بيتلغي دلوقتي: بنفتح نافذة السبب
  const [cancelling, setCancelling] = useState("");
  const [busyId, setBusyId] = useState("");
  const { t } = useI18n();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api<{ requests: FoodRequest[] }>(
        "/requests/incoming?limit=50",
      );
      setRequests(response.data.requests);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (
    requestId: string,
    action: "accept" | "reject" | "cancel",
    body: Record<string, unknown> = {},
  ) => {
    setError("");
    setBusyId(requestId);
    try {
      const response = await api<{ pickupCode?: string | null }>(
        `/requests/${requestId}/${action}`,
        { method: "PATCH", body },
      );

      // كود الاستلام بيرجع مع القبول، بنحطه في الصف على طول من غير ما نعيد التحميل
      const pickupCode = response.data?.pickupCode ?? null;

      await load();

      if (pickupCode) {
        setRequests((current) =>
          current.map((item) =>
            item._id === requestId ? { ...item, pickupCode } : item,
          ),
        );
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId("");
    }
  };

  const visible = useMemo(
    () =>
      filter === "All"
        ? requests
        : requests.filter((request) => request.status === filter),
    [requests, filter],
  );

  const pendingCount = requests.filter(
    (request) => request.status === "Pending",
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Incoming Requests")}
        description={t(
          "Accept the charity that can collect the food in time. The distance is measured from your pickup point to the charity address.",
        )}
        actions={
          <Link to="/donor" className="btn-ghost">
            {t("My Donations")}
          </Link>
        }
      />

      {pendingCount > 0 ? (
        <div className="rounded-lg border border-warn-100 bg-warn-50 px-4 py-2.5 text-sm text-warn-700">
          {t("{count} requests are waiting for your answer.", {
            count: pendingCount,
          })}
        </div>
      ) : null}

      {error ? <ErrorBox message={error} /> : null}

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((item) => {
          const count =
            item.key === "All"
              ? requests.length
              : requests.filter((request) => request.status === item.key)
                  .length;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === item.key
                  ? "bg-ink-900 text-white"
                  : "bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-100"
              }`}
            >
              {t(item.label)} ({count})
            </button>
          );
        })}
      </div>

      {loading ? <SkeletonList rows={3} /> : null}

      {!loading && requests.length === 0 ? (
        <EmptyState
          title={t("No requests yet")}
          hint={t(
            "When a charity requests one of your donations it will appear here.",
          )}
          action={
            <Link to="/donor/new" className="btn-primary">
              {t("New Donation")}
            </Link>
          }
        />
      ) : null}

      {!loading && requests.length > 0 && visible.length === 0 ? (
        <EmptyState
          title={t("No requests with this status")}
          hint={t("Pick another status to see your requests.")}
        />
      ) : null}

      <div className="space-y-4">
        {visible.map((request) => {
          const donation = request.donationId as Donation;
          const charity = request.charityId as User;
          const away = distanceLabel(request.distanceKm);

          return (
            <SectionCard key={request._id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink-900">
                    {donation?.title ?? t("Donation")}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {personName(charity)}
                    {charity?.address ? ` · ${charity.address}` : ""}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                    {away ? (
                      <span className="chip">
                        {away} {t("from the pickup point")}
                      </span>
                    ) : (
                      <span className="rounded-full bg-warn-50 px-2 py-0.5 font-medium text-warn-700">
                        {t(
                          "Distance unknown, the charity has no location saved",
                        )}
                      </span>
                    )}
                    {charity?.phone ? (
                      <span className="chip">
                        {t("Phone")}: {charity.phone}
                      </span>
                    ) : null}
                    {donation?.pickupAddress ? (
                      <span className="chip max-w-full truncate">
                        {t("Pickup")}: {donation.pickupAddress}
                      </span>
                    ) : null}
                  </div>

                  {request.note ? (
                    <p className="mt-2 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">
                      &quot;{request.note}&quot;
                    </p>
                  ) : null}
                </div>
                <StatusBadge status={request.status} size="md" />
              </div>

              <p className="mt-2 text-xs text-ink-400">
                {t("Requested")} {formatDateTime(request.createdAt)}
              </p>

              {request.tracking ? (
                <TrackingTimeline tracking={request.tracking} />
              ) : null}

              <PickupPanel request={request} role="Donor" onChanged={load} />

              {request.status === "Accepted" && request.pickupCode ? (
                <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-700">
                    {t("Pickup code")}
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-[0.3em] text-brand-800">
                    {request.pickupCode}
                  </p>
                  <p className="mt-1 text-xs text-brand-900/80">
                    {t(
                      "Show this code to the charity when they collect the food. They type it in their app to confirm the pickup, so nobody else can claim your donation.",
                    )}
                  </p>
                </div>
              ) : null}

              {request.status === "Delivered" && !request.rating ? (
                <RatingForm requestId={request._id} onDone={() => void load()} />
              ) : null}

              {request.rating ? (
                <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-800">
                  {t("You rated this charity")}{" "}
                  {"★".repeat(request.rating.stars)} ({request.rating.stars}/5)
                  {request.rating.comment
                    ? ` · "${request.rating.comment}"`
                    : ""}
                </p>
              ) : null}

              {request.cancellationReason ? (
                <p className="mt-3 rounded-lg bg-ink-100 px-3 py-2 text-xs text-ink-700">
                  {t("Cancellation reason")}: {request.cancellationReason}
                </p>
              ) : null}

              {/* شريط الإجراءات: أهم إجراء أول، والباقي ثانوي */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                {request.status === "Pending" ? (
                  <>
                    <button
                      className="btn-primary"
                      disabled={busyId === request._id}
                      onClick={() => void act(request._id, "accept")}
                    >
                      {busyId === request._id ? t("Saving...") : t("Accept")}
                    </button>
                    <button
                      className="btn-ghost"
                      disabled={busyId === request._id}
                      onClick={() => void act(request._id, "reject")}
                    >
                      {t("Reject")}
                    </button>
                  </>
                ) : null}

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

                {donation?._id ? (
                  <Link
                    to={`/donor/donations/${donation._id}`}
                    className="btn-ghost"
                  >
                    {t("Open donation")}
                  </Link>
                ) : null}

                {request.status === "Pending" ||
                request.status === "Accepted" ? (
                  <button
                    type="button"
                    className="btn-ghost ms-auto text-danger-700"
                    onClick={() => setCancelling(request._id)}
                  >
                    {t("Cancel request")}
                  </button>
                ) : null}
              </div>
            </SectionCard>
          );
        })}
      </div>

      {cancelling ? (
        <CancelDialog
          busy={busyId === cancelling}
          onCancel={() => setCancelling("")}
          onConfirm={(reason) => {
            const target = cancelling;
            setCancelling("");
            void act(target, "cancel", { reason });
          }}
        />
      ) : null}
    </div>
  );
};
