import { useI18n } from "../lib/i18n";
import type { Tracking } from "../types";

// خط تتبع الطلب: كل مرحلة ووقتها، والخطوة الجاية على المستخدم
export const TrackingTimeline = ({ tracking }: { tracking: Tracking }) => {
  const { t, formatDate } = useI18n();

  // الطلب اللي خلص أو اتلغى مالوش "خطوة جاية": بنعرض حالته في الشارة بس
  const terminal =
    tracking.nextStep === "done" ||
    tracking.nextStep === "cancelled" ||
    tracking.nextStep === "rejected";
  const nextStep = terminal ? "" : tracking.nextStep;

  return (
    <div className="mt-4 rounded-lg bg-ink-50 px-3 py-3">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
        {tracking.stages.map((stage, index) => (
          <li key={stage.key} className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 ${
                stage.done
                  ? "bg-brand-600 font-medium text-white"
                  : "bg-white text-ink-500 ring-1 ring-inset ring-ink-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  stage.done ? "bg-white" : "bg-ink-300"
                }`}
                aria-hidden="true"
              />
              {t(stage.key)}
              {stage.at ? (
                <span
                  className={stage.done ? "text-white/80" : "text-ink-400"}
                >
                  {formatDate(stage.at)}
                </span>
              ) : null}
            </span>
            {index < tracking.stages.length - 1 ? (
              <span
                className="h-px w-4 shrink-0 bg-ink-200"
                aria-hidden="true"
              />
            ) : null}
          </li>
        ))}
      </ol>

      {nextStep || tracking.scheduledAt || tracking.overdue ? (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        {nextStep ? (
          <span className="rounded-full bg-white px-2 py-1 font-medium text-ink-700 ring-1 ring-inset ring-ink-200">
            {t("Next step")}: {t(nextStep)}
          </span>
        ) : null}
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
      ) : null}
    </div>
  );
};
