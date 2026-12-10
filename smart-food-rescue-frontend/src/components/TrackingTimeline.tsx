import { useI18n } from "../lib/i18n";
import type { Tracking } from "../types";

// خط تتبع الطلب: كل مرحلة ووقتها، والخطوة الجاية على المستخدم
export const TrackingTimeline = ({ tracking }: { tracking: Tracking }) => {
  const { t, formatDate } = useI18n();

  return (
    <div className="mt-4">
      <ol className="flex flex-wrap items-center gap-2 text-xs">
        {tracking.stages.map((stage) => (
          <li
            key={stage.key}
            className={`flex items-center gap-1 rounded-full px-2 py-1 ${
              stage.done
                ? "bg-brand-50 font-medium text-brand-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <span>{t(stage.key)}</span>
            {stage.at ? (
              <span className="text-[11px] text-slate-500">
                {formatDate(stage.at)}
              </span>
            ) : null}
          </li>
        ))}
      </ol>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-slate-900/5 px-2 py-1 text-slate-700">
          {t("Next step")}: {t(tracking.nextStep)}
        </span>
        {tracking.scheduledAt ? (
          <span className="rounded-full bg-brand-50 px-2 py-1 text-brand-700">
            {t("Pickup scheduled")}: {formatDate(tracking.scheduledAt)}
          </span>
        ) : null}
        {tracking.overdue ? (
          <span className="rounded-full bg-danger-50 px-2 py-1 font-medium text-danger-700">
            {t("Pickup time is overdue")}
          </span>
        ) : null}
      </div>
    </div>
  );
};
