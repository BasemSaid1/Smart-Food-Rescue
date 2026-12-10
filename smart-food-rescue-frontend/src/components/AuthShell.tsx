import type { ReactNode } from "react";
import { Leaf } from "./Leaf";
import { useI18n } from "../lib/i18n";

// شكل واحد لكل صفحات الدخول والتسجيل واستعادة كلمة المرور:
// فورم في النص على خلفية فاتحة، من غير أي بانل تسويقي جانبي.
export const AuthShell = ({
  title,
  subtitle,
  width = "max-w-[400px]",
  children,
}: {
  title: string;
  subtitle?: string;
  width?: string;
  children: ReactNode;
}) => {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink-50 px-4 py-10">
      <div className={`w-full ${width}`}>
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white">
            <Leaf className="h-5 w-5" />
          </span>
          <p className="text-base font-semibold tracking-tight text-ink-900">
            {t("Smart Food Rescue")}
          </p>
        </div>

        <div className="card p-6">
          <h1 className="text-lg font-semibold tracking-tight text-ink-900">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-sm leading-6 text-ink-500">{subtitle}</p>
          ) : null}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
};
