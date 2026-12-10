import { useState } from "react";
import { api, errorMessage } from "../lib/api";
import { useI18n } from "../lib/i18n";
import DateTimeField from "./DateTimeField";
import { localInputToIso } from "../lib/dates";
import type { FoodRequest } from "../types";

// موعد الاستلام: الجمعية بتقترح، والمتبرع بيأكد.
// نفس الكومبوننت بيظهر للطرفين حسب الدور.
export const PickupPanel = ({
  request,
  role,
  onChanged,
}: {
  request: FoodRequest;
  role: "Donor" | "Charity";
  onChanged: () => void | Promise<void>;
}) => {
  const { t, formatDate } = useI18n();
  const [scheduledAt, setScheduledAt] = useState("");
  const [windowMinutes, setWindowMinutes] = useState(60);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pickup = request.pickup;

  const schedule = async () => {
    // التحويل لـ ISO من مكونات الوقت المحلي، من غير انزياح توقيت
    const iso = localInputToIso(scheduledAt);

    if (!iso) {
      setError(t("Pick a date and time"));
      return;
    }

    if (new Date(iso).getTime() <= Date.now()) {
      setError(t("The pickup time must be in the future"));
      return;
    }

    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request._id}/schedule`, {
        method: "PATCH",
        body: {
          scheduledAt: iso,
          windowMinutes,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      await onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request._id}/schedule/confirm`, {
        method: "PATCH",
        body: {},
      });
      await onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (request.status !== "Accepted") return null;

  return (
    <div className="mt-3 w-full rounded-lg border border-ink-200 bg-white px-3 py-3">
      <p className="text-sm font-medium text-ink-800">{t("Pickup scheduled")}</p>

      {pickup ? (
        <div className="mt-1 text-xs text-ink-600">
          <p className="font-medium text-ink-800">
            {formatDate(pickup.scheduledAt)} ·{" "}
            {t("{count} minutes window", { count: pickup.windowMinutes })}
          </p>
          {pickup.note ? <p className="mt-1">{pickup.note}</p> : null}
          <p className="mt-1">
            {pickup.confirmedAt
              ? `${t("Confirmed at")}: ${formatDate(pickup.confirmedAt)}`
              : t("Waiting for the donor to confirm the time")}
          </p>
        </div>
      ) : (
        <p className="mt-1 text-xs text-ink-600">{t("No pickup time yet.")}</p>
      )}

      {role === "Charity" && !pickup?.confirmedAt ? (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div>
            <label className="label">{t("Pickup time")}</label>
            <DateTimeField
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
            />
          </div>
          <div>
            <label className="label">{t("Pickup window")}</label>
            <select
              className="input"
              value={windowMinutes}
              onChange={(event) => setWindowMinutes(Number(event.target.value))}
            >
              {[30, 60, 90, 120].map((value) => (
                <option key={value} value={value}>
                  {t("{count} minutes", { count: value })}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[10rem] flex-1">
            <label className="label">{t("Note")}</label>
            <input
              className="input w-full"
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !scheduledAt}
            onClick={() => void schedule()}
          >
            {busy ? t("Saving...") : t("schedulePickup")}
          </button>
        </div>
      ) : null}

      {role === "Donor" && pickup && !pickup.confirmedAt ? (
        <button
          type="button"
          className="btn-primary mt-2"
          disabled={busy}
          onClick={() => void confirm()}
        >
          {busy ? t("Saving...") : t("confirmPickupTime")}
        </button>
      ) : null}

      {error ? <p className="mt-2 text-xs text-danger-600">{error}</p> : null}
    </div>
  );
};
