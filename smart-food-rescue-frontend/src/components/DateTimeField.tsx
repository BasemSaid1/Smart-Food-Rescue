import { useRef, type ChangeEvent } from "react";
import { dateLabel } from "../lib/dates";
import { useI18n } from "../lib/i18n";

interface IDateTimeFieldProps {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  className?: string;
}

/**
 * حقل تاريخ ووقت بيعرض التاريخ بالعربي في الواجهة العربي.
 * المتصفح بيرسم نص input من نوع datetime-local بلغة المتصفح نفسه
 * (12/10/2026, 12:30 PM) مهما كانت لغة الصفحة، فبنخفي النص بتاعه
 * وبنحط نص منسق بإيدينا فوقه. أول ما الحقل ياخد فوكس بيرجع النص
 * الأصلي عشان المستخدم يقدر يكتب أو يفتح منتقي التاريخ عادي.
 */
export default function DateTimeField({
  value,
  onChange,
  required,
  className = "",
}: IDateTimeFieldProps) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLInputElement>(null);

  // الضغط على أي حتة في الحقل بيفتح منتقي التاريخ بتاع المتصفح
  const openPicker = () => {
    const input = ref.current as
      | (HTMLInputElement & { showPicker?: () => void })
      | null;
    try {
      input?.showPicker?.();
    } catch {
      // بعض المتصفحات بتمنع showPicker من غير تفاعل مباشر: بنسيب الحقل عادي
    }
  };

  return (
    <div className={`dt-field ${className}`} onClick={openPicker}>
      <input
        ref={ref}
        type="datetime-local"
        className="input dt-native"
        value={value}
        onChange={onChange}
        required={required}
      />
      <span className="dt-display" aria-hidden="true">
        {value ? dateLabel(value, lang, true) : t("Pick a date and time")}
      </span>
      <svg
        className="dt-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    </div>
  );
}
