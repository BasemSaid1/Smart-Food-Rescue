import { useT } from "../lib/i18n";

const colors: Record<string, string> = {
  Available: "bg-emerald-100 text-emerald-700",
  Reserved: "bg-amber-100 text-amber-700",
  Completed: "bg-sky-100 text-sky-700",
  Expired: "bg-slate-200 text-slate-600",
  Cancelled: "bg-slate-200 text-slate-600",
  Pending: "bg-amber-100 text-amber-700",
  Accepted: "bg-brand-100 text-brand-700",
  Rejected: "bg-red-100 text-red-700",
  PickedUp: "bg-indigo-100 text-indigo-700",
  Delivered: "bg-emerald-100 text-emerald-700",
};

// الحالة بتظهر بلغة الواجهة الحالية
export const StatusBadge = ({ status }: { status: string }) => {
  const t = useT();

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
        colors[status] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {t(status)}
    </span>
  );
};
