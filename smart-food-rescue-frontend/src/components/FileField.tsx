import { useId, type ChangeEvent } from "react";

interface IFileFieldProps {
  label: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  names?: string[];
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/**
 * زرار اختيار ملفات بالتصميم بتاعنا.
 * input الأصلي مخفي لأن المتصفح بيكتب جواه "No file chosen" بلغة المتصفح،
 * وده كان بيطلع إنجليزي جوه الواجهة العربي.
 */
export default function FileField({
  label,
  accept,
  multiple,
  disabled,
  names,
  onChange,
}: IFileFieldProps) {
  const id = useId();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
      />
      <label
        htmlFor={id}
        className={`btn-ghost ${
          disabled ? "pointer-events-none opacity-50" : "cursor-pointer"
        }`}
      >
        {label}
      </label>
      {names && names.length > 0 ? (
        <span className="min-w-0 flex-1 truncate text-xs text-slate-500">
          {names.join(", ")}
        </span>
      ) : null}
    </div>
  );
}
