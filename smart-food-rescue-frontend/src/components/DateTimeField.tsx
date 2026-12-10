import { useRef, type ChangeEvent } from "react";
import { dateTimeWithWeekday } from "../lib/dates";
import { useI18n } from "../lib/i18n";

interface IDateTimeFieldProps {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  className?: string;
  id?: string;
}

/**
 * حقل تاريخ ووقت بيعرض التاريخ بالعربي في الواجهة العربي.
 * المتصفح بيرسم نص input من نوع datetime-local بلغة المتصفح نفسه
 * (12/10/2026, 12:30 PM) مهما كانت لغة الصفحة، فبنخفي النص بتاعه
 * وبنحط نص منسق بإيدينا فوقه، ومعاه يوم الأسبوع عشان الموعد مايتقراش غلط.
 * أول ما الحقل ياخد فوكس بيرجع النص الأصلي عشان المستخدم يكتب أو يفتح المنتقي.
 *
 * القيمة اللي بتخرج من هنا "YYYY-MM-DDTHH:mm" بالتوقيت المحلي،
 * والتحويل لـ ISO بيتم في lib/dates عبر localInputToIso (من غير انزياح).
 */
export default function DateTimeField({
  value,
  onChange,
  required,
  className = "",
  id,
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
        id={id}
        type="datetime-local"
        className="input dt-native"
        value={value}
        onChange={onChange}
        required={required}
        aria-label={t("Pick a date and time")}
      />
      <span className="dt-display" aria-hidden="true">
        {value
          ? dateTimeWithWeekday(value, lang)
          : t("Pick a date and time")}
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
