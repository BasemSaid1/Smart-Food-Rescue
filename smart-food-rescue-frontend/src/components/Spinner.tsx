import { useT } from "../lib/i18n";

export const Spinner = ({ label = "Loading..." }: { label?: string }) => {
  const t = useT();

  return (
    <div className="flex items-center gap-3 py-10 text-sm text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      {t(label)}
    </div>
  );
};

export const ErrorBox = ({ message }: { message: string }) => (
  <div className="rounded-lg border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-700">
    {message}
  </div>
);

// عنوان الرسالة الفاضية بيترجم هنا مرة واحدة، فكل الشاشات بتستفيد
export const EmptyState = ({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) => {
  const t = useT();

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <p className="font-medium text-slate-700">{t(title)}</p>
      {hint ? <p className="mt-1 text-sm text-slate-500">{t(hint)}</p> : null}
    </div>
  );
};
