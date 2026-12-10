import pathlib

# 1) الشكل الموحّد لصفحات الدخول والتسجيل: كارت في النص على خلفية فاتحة، بدون بانل تسويقي
shell = '''import type { ReactNode } from "react";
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
'''
pathlib.Path('src/components/AuthShell.tsx').write_text(shell)

# 2) الليبل: حجم مقروء، من غير حروف كابيتال (مالهاش معنى في العربي) ومسافة واضحة عن الحقل
css = pathlib.Path('src/index.css')
s = css.read_text()
old_label = '''  .label {
    @apply mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400;
  }'''
new_label = '''  .label {
    @apply mb-1.5 block text-xs font-medium text-ink-600;
  }'''
assert old_label in s
css.write_text(s.replace(old_label, new_label, 1))

# 3) صفحة الدخول: كارت في النص، بدون اللوحة الغامقة
p = pathlib.Path('src/pages/Login.tsx')
s = p.read_text()
start = s.index('  return (\n    <div className="min-h-screen lg:grid')
s = s[:start] + '''  return (
    <AuthShell
      title={t("Sign in")}
      subtitle={t("Rescue surplus food, feed people")}
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <ErrorBox message={error} /> : null}
        {!error && sessionExpired ? (
          <ErrorBox message={t("Your session expired, please sign in again")} />
        ) : null}

        <div>
          <label className="label" htmlFor="email">
            {t("Email")}
          </label>
          <input
            id="email"
            type="email"
            className="input"
            placeholder="name@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="password">
            {t("Password")}
          </label>
          <input
            id="password"
            type="password"
            className="input"
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <div className="text-end text-sm">
          <Link to="/forgot-password" className="text-brand-700 hover:underline">
            {t("Forgot your password?")}
          </Link>
        </div>

        <button className="btn-primary w-full" disabled={loading}>
          {loading ? t("Signing in...") : t("Sign in")}
        </button>

        <p className="text-center text-sm text-ink-500">
          {t("New here?")}{" "}
          <Link to="/signup" className="text-brand-700 hover:underline">
            {t("Create an account")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};
'''
s = s.replace('import { Leaf } from "../components/Leaf";\n', 'import { AuthShell } from "../components/AuthShell";\n', 1)
p.write_text(s)

# 4) استعادة كلمة المرور
p = pathlib.Path('src/pages/ForgotPassword.tsx')
s = p.read_text()
s = s.replace('import { useI18n } from "../lib/i18n";', 'import { useI18n } from "../lib/i18n";\nimport { AuthShell } from "../components/AuthShell";', 1)
s = s.replace('''  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <form onSubmit={submit} className="card space-y-4">
          <h1 className="text-base font-semibold">
            {t("Forgot your password?")}
          </h1>
          <p className="text-sm text-ink-500">
            {t(
              "Enter your account email and we will send you a link to choose a new password.",
            )}
          </p>

''', '''  return (
    <AuthShell
      title={t("Forgot your password?")}
      subtitle={t(
        "Enter your account email and we will send you a link to choose a new password.",
      )}
    >
      <form onSubmit={submit} className="space-y-4">
''', 1)
s = s.replace('''          <p className="text-center text-sm text-ink-500">
            <Link to="/login" className="text-brand-700 hover:underline">
              {t("Back to sign in")}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );''', '''        <p className="text-center text-sm text-ink-500">
          <Link to="/login" className="text-brand-700 hover:underline">
            {t("Back to sign in")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );''', 1)
p.write_text(s)

# 5) تغيير كلمة المرور
p = pathlib.Path('src/pages/ResetPassword.tsx')
s = p.read_text()
s = s.replace('import { useI18n } from "../lib/i18n";', 'import { useI18n } from "../lib/i18n";\nimport { AuthShell } from "../components/AuthShell";', 1)
s = s.replace('''  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <form onSubmit={submit} className="card space-y-4">
          <h1 className="text-base font-semibold">
            {t("Choose a new password")}
          </h1>

''', '''  return (
    <AuthShell title={t("Choose a new password")}>
      <form onSubmit={submit} className="space-y-4">
''', 1)
p.write_text(s)

print("done")
