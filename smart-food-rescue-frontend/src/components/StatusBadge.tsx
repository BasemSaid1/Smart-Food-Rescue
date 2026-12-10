import { useT } from "../lib/i18n";

// لون + نقطة لكل حالة: الحالة تبان من أول نظرة حتى قبل قراءة الكلمة
const styles: Record<string, { className: string; dot: string }> = {
  Available: {
    className: "bg-brand-50 text-brand-700 ring-brand-200",
    dot: "bg-brand-600",
  },
  Reserved: {
    className: "bg-warn-50 text-warn-700 ring-warn-100",
    dot: "bg-warn-600",
  },
  Completed: {
    className: "bg-ink-100 text-ink-700 ring-ink-200",
    dot: "bg-ink-500",
  },
  Expired: {
    className: "bg-ink-100 text-ink-500 ring-ink-200",
    dot: "bg-ink-400",
  },
  Cancelled: {
    className: "bg-ink-100 text-ink-500 ring-ink-200",
    dot: "bg-ink-400",
  },
  Pending: {
    className: "bg-warn-50 text-warn-700 ring-warn-100",
    dot: "bg-warn-600",
  },
  Accepted: {
    className: "bg-brand-50 text-brand-700 ring-brand-200",
    dot: "bg-brand-600",
  },
  Rejected: {
    className: "bg-danger-50 text-danger-700 ring-danger-100",
    dot: "bg-danger-600",
  },
  PickedUp: {
    className: "bg-brand-50 text-brand-700 ring-brand-200",
    dot: "bg-brand-500",
  },
  Delivered: {
    className: "bg-brand-600 text-white ring-brand-600",
    dot: "bg-white",
  },
};

// الحالة بتظهر بلغة الواجهة الحالية
export const StatusBadge = ({
  status,
  size = "sm",
}: {
  status: string;
  size?: "sm" | "md";
}) => {
  const t = useT();
  const style = styles[status] ?? {
    className: "bg-ink-100 text-ink-600 ring-ink-200",
    dot: "bg-ink-400",
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs"
      } ${style.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {t(status)}
    </span>
  );
};
