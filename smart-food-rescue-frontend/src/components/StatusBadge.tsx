import { useT } from "../lib/i18n";

const colors: Record<string, string> = {
  Available: "bg-brand-50 text-brand-700",
  Reserved: "bg-warn-50 text-warn-700",
  Completed: "bg-ink-100 text-ink-600",
  Expired: "bg-ink-100 text-ink-500",
  Cancelled: "bg-ink-100 text-ink-500",
  Pending: "bg-warn-50 text-warn-700",
  Accepted: "bg-brand-50 text-brand-700",
  Rejected: "bg-danger-50 text-danger-600",
  PickedUp: "bg-ink-100 text-ink-700",
  Delivered: "bg-brand-600 text-white",
};

// الحالة بتظهر بلغة الواجهة الحالية
export const StatusBadge = ({ status }: { status: string }) => {
  const t = useT();

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
        colors[status] ?? "bg-ink-100 text-ink-600"
      }`}
    >
      {t(status)}
    </span>
  );
};
