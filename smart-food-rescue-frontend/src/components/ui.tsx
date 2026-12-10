import type { ReactNode } from "react";
import { useT } from "../lib/i18n";

// ===== رأس الصفحة =====
// كل شاشة ليها نفس الرأس: عنوان واضح + سطر توضيحي + إجراء أساسي واحد على اليمين
export const PageHeader = ({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) => (
  <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-xl font-semibold tracking-tight text-ink-900 sm:text-[22px]">
        {title}
      </h1>
      {description ? (
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-500">
          {description}
        </p>
      ) : null}
    </div>
    {actions ? (
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    ) : null}
  </div>
);

// ===== كارت قسم =====
// نفس شكل الكارت في كل الصفحات، وعنوان القسم موحّد
export const SectionCard = ({
  title,
  description,
  actions,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) => {
  const hasHead = Boolean(title || description || actions);

  return (
    <section className={`card ${className}`}>
      {hasHead ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-sm font-semibold text-ink-900">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-1 text-sm leading-relaxed text-ink-500">
                {description}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>
      ) : null}
      <div className={hasHead ? "mt-4" : ""}>{children}</div>
    </section>
  );
};

// ===== حقل بحقل: عنوان + علامة مطلوب + تلميح =====
export const Field = ({
  label,
  hint,
  required,
  htmlFor,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) => (
  <div className={className}>
    <label className="label" htmlFor={htmlFor}>
      {label}
      {required ? (
        <span className="ms-1 text-danger-600" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
    {children}
    {hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
  </div>
);

// ===== حالات التحميل =====
export const Spinner = ({ label = "Loading..." }: { label?: string }) => {
  const t = useT();

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-4 py-5 text-sm text-ink-500"
    >
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-300 border-t-brand-600" />
      {t(label)}
    </div>
  );
};

// هيكل تحميل للقوائم: بيبان أفضل من فراغ وقت انتظار البيانات
export const SkeletonList = ({ rows = 3 }: { rows?: number }) => (
  <div className="space-y-3" aria-hidden="true">
    {Array.from({ length: rows }).map((_, index) => (
      <div key={index} className="card animate-pulse">
        <div className="h-3 w-1/3 rounded bg-ink-200" />
        <div className="mt-3 h-3 w-2/3 rounded bg-ink-100" />
        <div className="mt-2 h-3 w-1/2 rounded bg-ink-100" />
      </div>
    ))}
  </div>
);

// ===== الرسائل =====
const MessageIcon = ({ path }: { path: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="mt-0.5 h-4 w-4 shrink-0"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);

export const ErrorBox = ({ message }: { message: string }) => (
  <div
    role="alert"
    className="flex items-start gap-2 rounded-lg border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-700"
  >
    <MessageIcon path="M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <p className="min-w-0">{message}</p>
  </div>
);

export const SuccessBox = ({ message }: { message: string }) => (
  <div
    role="status"
    className="flex items-start gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800"
  >
    <MessageIcon path="M20 6 9 17l-5-5" />
    <p className="min-w-0">{message}</p>
  </div>
);

export const InfoBox = ({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) => (
  <div className="rounded-lg border border-ink-200 bg-ink-50 px-4 py-3 text-sm text-ink-600">
    {title ? <p className="font-medium text-ink-800">{title}</p> : null}
    <div className={title ? "mt-1" : ""}>{children}</div>
  </div>
);

export const WarnBox = ({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) => (
  <div className="rounded-lg border border-warn-100 bg-warn-50 px-4 py-3 text-sm text-warn-700">
    {title ? <p className="font-medium">{title}</p> : null}
    <div className={title ? "mt-1" : ""}>{children}</div>
  </div>
);

// ===== لا بيانات =====
export const EmptyState = ({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) => {
  const t = useT();

  return (
    <div className="rounded-xl border border-dashed border-ink-300 bg-white px-6 py-12 text-center">
      <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-ink-100 text-ink-500">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M3 7h18M3 12h18M3 17h10" />
        </svg>
      </span>
      <p className="mt-3 font-medium text-ink-800">{t(title)}</p>
      {hint ? (
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">{t(hint)}</p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
};

// ===== تأكيد قبل إجراء مش سهل الرجوع فيه =====
export const ConfirmDialog = ({
  title,
  description,
  confirmLabel,
  busy = false,
  danger = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  description?: string;
  confirmLabel: string;
  busy?: boolean;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => {
  const t = useT();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
      >
        <h2 className="text-base font-semibold text-ink-900">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-ink-500">{description}</p>
        ) : null}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            {t("Keep it")}
          </button>
          <button
            type="button"
            className={danger ? "btn-danger" : "btn-primary"}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? t("Saving...") : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
