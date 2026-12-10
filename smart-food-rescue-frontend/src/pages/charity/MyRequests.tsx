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
import { distanceLabel, personName } from "../../lib/format";
import { TrackingTimeline } from "../../components/TrackingTimeline";
import { PickupPanel } from "../../components/PickupPanel";
import { ProofUpload } from "../../components/ProofUpload";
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

export const MyRequests = () => {
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [filter, setFilter] = useState<RequestStatus | "All">("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // كود الاستلام اللي الجمعية بتكتبه لكل طلب
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  // الطلب اللي بيتلغي دلوقتي: بنفتح نافذة السبب
  const [cancelling, setCancelling] = useState<string>("");
  const { t } = useI18n();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api<{ requests: FoodRequest[] }>(
        "/requests/my?limit=50",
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
    action: "pickup" | "deliver" | "cancel",
    body: Record<string, unknown> = {},
  ) => {
    setError("");
    setBusyId(requestId);
    try {
      await api(`/requests/${requestId}/${action}`, {
        method: "PATCH",
        body,
      });
      await load();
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

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("My Requests")}
        description={t("Follow each pickup from request to delivery.")}
        actions={
          <Link to="/charity" className="btn-ghost">
            {t("Browse Food")}
          </Link>
        }
      />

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
          hint={t("Browse available food and send your first request.")}
          action={
            <Link to="/charity" className="btn-primary">
              {t("Browse Food")}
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
          const donor = request.donorId as User;
          const away = distanceLabel(request.distanceKm);

          return (
            <SectionCard key={request._id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink-900">
                    {donation?.title ?? t("Donation")}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {personName(donor)}
                    {donation?.pickupAddress
                      ? ` · ${donation.pickupAddress}`
                      : ""}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                    <span className="chip">
                      {donation?.quantityKg ?? "-"} {t("kg")}
                    </span>
                    {away ? (
                      <span className="chip">
                        {away} {t("from your charity")}
                      </span>
                    ) : null}
                  </div>
                </div>
                <StatusBadge status={request.status} size="md" />
              </div>

              {request.tracking ? (
                <TrackingTimeline tracking={request.tracking} />
              ) : (
                <ol className="mt-4 flex flex-wrap gap-2 text-xs">
                  {request.timeline.map((entry, index) => (
                    <li
                      key={`${entry.status}-${index}`}
                      className="rounded-full bg-ink-100 px-2 py-1 text-ink-600"
                    >
                      {t(entry.status)}
                    </li>
                  ))}
                </ol>
              )}

              <PickupPanel request={request} role="Charity" onChanged={load} />

              <ProofUpload request={request} onChanged={load} />

              {/* تأكيد الاستلام بالكود: أهم إجراء في حالة Accepted */}
              {request.status === "Accepted" ? (
                <div className="mt-3 rounded-lg border border-ink-200 bg-ink-50 px-3 py-3">
                  <p className="text-sm font-medium text-ink-800">
                    {t("Confirm the pickup with the donor's code")}
                  </p>
                  <p className="text-xs text-ink-500">
                    {t(
                      "The donor shows a 4-digit code at collection. Typing it here proves the food was handed over.",
                    )}
                  </p>
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <div>
                      <label className="label" htmlFor={`code-${request._id}`}>
                        {t("Pickup code")}
                      </label>
                      <input
                        id={`code-${request._id}`}
                        className="input w-28 text-center tracking-[0.3em]"
                        inputMode="numeric"
                        maxLength={4}
                        value={codes[request._id] ?? ""}
                        onChange={(event) =>
                          setCodes((current) => ({
                            ...current,
                            [request._id]: event.target.value.replace(
                              /\D/g,
                              "",
                            ),
                          }))
                        }
                        placeholder="0000"
                      />
                    </div>
                    <button
                      className="btn-primary"
                      disabled={
                        busyId === request._id ||
                        (codes[request._id] ?? "").length !== 4
                      }
                      onClick={() =>
                        void act(request._id, "pickup", {
                          code: codes[request._id] ?? "",
                        })
                      }
                    >
                      {busyId === request._id
                        ? t("Checking...")
                        : t("confirmPickup")}
                    </button>
                  </div>
                </div>
              ) : null}

              {/* شريط الإجراءات */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                {request.status === "PickedUp" ? (
                  <button
                    className="btn-primary"
                    disabled={busyId === request._id}
                    onClick={() => void act(request._id, "deliver")}
                  >
                    {busyId === request._id
                      ? t("Saving...")
                      : t("Mark delivered")}
                  </button>
                ) : null}

                <RequestChat
                  requestId={request._id}
                  otherName={personName(donor)}
                  otherRole="Donor"
                  unread={request.unreadMessages ?? 0}
                  canSend={
                    request.status === "Pending" ||
                    request.status === "Accepted" ||
                    request.status === "PickedUp"
                  }
                />

                {donation?._id ? (
                  <Link
                    to={`/charity/donations/${donation._id}`}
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
