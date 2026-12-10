import { useState } from "react";
import { useI18n } from "../lib/i18n";

// نافذة إلغاء بسبب: السبب مطلوب عشان يتسجل في سجل الإدارة
export const CancelDialog = ({
  title,
  busy = false,
  onCancel,
  onConfirm,
}: {
  title?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) => {
  const { t } = useI18n();
  const [reason, setReason] = useState("");

  const valid = reason.trim().length >= 3;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold">{title ?? t("Cancel request")}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("Why are you cancelling?")}
        </p>

        <textarea
          className="input mt-3 h-24 w-full"
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={t("Cancellation reason")}
        />

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            {t("Keep it")}
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!valid || busy}
            onClick={() => onConfirm(reason.trim())}
          >
            {busy ? t("Saving...") : t("Cancel request")}
          </button>
        </div>
      </div>
    </div>
  );
};
