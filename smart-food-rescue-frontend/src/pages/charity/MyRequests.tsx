import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, User } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { distanceLabel, personName } from "../../lib/format";
import { TrackingTimeline } from "../../components/TrackingTimeline";
import { PickupPanel } from "../../components/PickupPanel";
import { ProofUpload } from "../../components/ProofUpload";
import { CancelDialog } from "../../components/CancelDialog";
import { RequestChat } from "../../components/RequestChat";
import { useI18n } from "../../lib/i18n";

export const MyRequests = () => {
  const [requests, setRequests] = useState<FoodRequest[]>([]);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("My Requests")}</h1>
        <p className="text-sm text-slate-500">
          {t("Follow each pickup from request to delivery.")}
        </p>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && requests.length === 0 ? (
        <EmptyState
          title={t("No requests yet")}
          hint={t("Browse available food and send your first request.")}
        />
      ) : null}

      <div className="space-y-3">
        {requests.map((request) => {
          const donation = request.donationId as Donation;
          const away = distanceLabel(request.distanceKm);

          return (
            <div key={request._id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{donation?.title ?? "Donation"}</p>
                  <p className="text-sm text-slate-500">
                    {donation?.quantityKg ?? "-"} {t("kg")} ·{" "}
                    {donation?.pickupAddress ?? ""}
                  </p>
                  {away ? (
                    <p className="mt-1 text-xs text-slate-500">
                      <span className="rounded-full bg-ink-100 px-2 py-0.5 font-medium text-ink-700">
                        {away} {t("from your charity")}
                      </span>
                    </p>
                  ) : null}
                </div>
                <StatusBadge status={request.status} />
              </div>

              {request.tracking ? (
                <TrackingTimeline tracking={request.tracking} />
              ) : (
                <ol className="mt-4 flex flex-wrap gap-2 text-xs">
                  {request.timeline.map((entry, index) => (
                    <li
                      key={`${entry.status}-${index}`}
                      className="rounded-full bg-slate-100 px-2 py-1 text-slate-600"
                    >
                      {t(entry.status)}
                    </li>
                  ))}
                </ol>
              )}

              <PickupPanel
                request={request}
                role="Charity"
                onChanged={load}
              />

              <ProofUpload request={request} onChanged={load} />

              <RequestChat
                requestId={request._id}
                otherName={personName(request.donorId as User)}
                unread={request.unreadMessages ?? 0}
                canSend={
                  request.status === "Pending" ||
                  request.status === "Accepted" ||
                  request.status === "PickedUp"
                }
              />

              <div className="mt-4 flex flex-wrap gap-2">
                {request.status === "Accepted" ? (
                  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                    <p className="text-sm font-medium">
                      {t("Confirm the pickup with the donor's code")}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t(
                        "The donor shows a 4-digit code at collection. Typing it here proves the food was handed over.",
                      )}
                    </p>
                    <div className="mt-2 flex flex-wrap items-end gap-2">
                      <div>
                        <label className="label text-xs">
                          {t("Pickup code")}
                        </label>
                        <input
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
                {request.status === "PickedUp" ? (
                  <button
                    className="btn-primary"
                    onClick={() => void act(request._id, "deliver")}
                  >
                    {t("Mark delivered")}
                  </button>
                ) : null}
                {request.status === "Pending" || request.status === "Accepted" ? (
                  <button
                    className="btn-ghost"
                    onClick={() => setCancelling(request._id)}
                  >
                    {t("Cancel request")}
                  </button>
                ) : null}
              </div>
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
