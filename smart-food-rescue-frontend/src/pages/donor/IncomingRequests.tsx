import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, User } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { distanceLabel, formatDateTime, personName } from "../../lib/format";
import { TrackingTimeline } from "../../components/TrackingTimeline";
import { PickupPanel } from "../../components/PickupPanel";
import { CancelDialog } from "../../components/CancelDialog";
import { RequestChat } from "../../components/RequestChat";
import { useI18n } from "../../lib/i18n";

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
      className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3"
    >
      <p className="text-sm font-medium">
        {t("How was the pickup with this charity?")}
      </p>
      <p className="text-xs text-slate-500">
        {t("Your rating is what builds the trust score on the Impact page.")}
      </p>

      {error ? <p className="mt-2 text-xs text-danger-600">{error}</p> : null}

      <div className="mt-2 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={t("{count} stars", { count: value })}
            onClick={() => setStars(value)}
            className={`text-2xl leading-none ${
              value <= stars ? "text-warn-600" : "text-slate-300"
            }`}
          >
            ★
          </button>
        ))}
        <span className="ml-2 text-xs text-slate-500">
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("Incoming Requests")}</h1>
        <p className="text-sm text-slate-500">
          {t(
            "Accept the charity that can collect the food in time. The distance is measured from your pickup point to the charity address.",
          )}
        </p>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && requests.length === 0 ? (
        <EmptyState
          title={t("No requests yet")}
          hint={t(
            "When a charity requests one of your donations it will appear here.",
          )}
        />
      ) : null}

      <div className="space-y-3">
        {requests.map((request) => {
          const donation = request.donationId as Donation;
          const charity = request.charityId as User;
          const away = distanceLabel(request.distanceKm);

          return (
            <div key={request._id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{donation?.title ?? "Donation"}</p>
                  <p className="text-sm text-slate-500">
                    {personName(charity)} - {charity?.address ?? "no address"}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {away ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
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
                      <span>
                        {t("Phone")}: {charity.phone}
                      </span>
                    ) : null}
                    {donation?.pickupAddress ? (
                      <span className="truncate">
                        {t("Pickup")}: {donation.pickupAddress}
                      </span>
                    ) : null}
                  </div>

                  {request.note ? (
                    <p className="mt-2 text-sm text-slate-600">
                      "{request.note}"
                    </p>
                  ) : null}
                </div>
                <StatusBadge status={request.status} />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <p className="text-xs text-slate-400">
                  {t("Requested")} {formatDateTime(request.createdAt)}
                </p>
                {donation?._id ? (
                  <Link
                    to={`/donor/donations/${donation._id}`}
                    className="text-xs text-brand-700 hover:underline"
                  >
                    {t("Open donation")}
                  </Link>
                ) : null}
              </div>

              {request.status === "Pending" ? (
                <div className="mt-3 flex gap-2">
                  <button
                    className="btn-primary"
                    onClick={() => void act(request._id, "accept")}
                  >
                    {t("Accept")}
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={() => void act(request._id, "reject")}
                  >
                    {t("Reject")}
                  </button>
                </div>
              ) : null}

              {request.tracking ? (
                <TrackingTimeline tracking={request.tracking} />
              ) : null}

              <PickupPanel request={request} role="Donor" onChanged={load} />

              <RequestChat
                requestId={request._id}
                otherName={personName(charity)}
                unread={request.unreadMessages ?? 0}
                canSend={
                  request.status === "Pending" ||
                  request.status === "Accepted" ||
                  request.status === "PickedUp"
                }
              />

              {request.status === "Accepted" && request.pickupCode ? (
                <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-3">
                  <p className="text-xs uppercase tracking-wide text-brand-700">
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

              {request.status === "Pending" ||
              request.status === "Accepted" ? (
                <button
                  type="button"
                  className="btn-ghost mt-3"
                  onClick={() => setCancelling(request._id)}
                >
                  {t("Cancel request")}
                </button>
              ) : null}

              {request.cancellationReason ? (
                <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
                  {t("Cancellation reason")}: {request.cancellationReason}
                </p>
              ) : null}

              {request.rating ? (
                <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-800">
                  {t("You rated this charity")} {"★".repeat(request.rating.stars)}{" "}
                  ({request.rating.stars}/5)
                  {request.rating.comment ? ` - "${request.rating.comment}"` : ""}
                </p>
              ) : null}
            </div>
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
