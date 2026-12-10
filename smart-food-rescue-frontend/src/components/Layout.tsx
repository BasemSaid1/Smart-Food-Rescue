import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { NotificationBell } from "./NotificationBell";
import { LanguageToggle } from "./LanguageToggle";
import { useI18n } from "../lib/i18n";
import { EmailVerifyBanner } from "./EmailVerifyBanner";
import { Leaf } from "./Leaf";
import type { Role } from "../types";

// مفاتيح الترجمة بتاعة القائمة، والنص الإنجليزي نفسه هو المفتاح
const links: Record<Role, Array<{ to: string; label: string }>> = {
  Donor: [
    { to: "/donor", label: "My Donations" },
    { to: "/donor/new", label: "New Donation" },
    { to: "/donor/requests", label: "Incoming Requests" },
    { to: "/impact", label: "Impact" },
    { to: "/profile", label: "My Profile" },
  ],
  Charity: [
    { to: "/charity", label: "Browse Food" },
    { to: "/charity/map", label: "Map View" },
    { to: "/charity/recommendations", label: "AI Picks" },
    { to: "/charity/requests", label: "My Requests" },
    { to: "/charity/needs", label: "Need Profile" },
    { to: "/impact", label: "Impact" },
    { to: "/profile", label: "My Profile" },
  ],
  Admin: [
    { to: "/admin", label: "Dashboard" },
    { to: "/admin/users", label: "Users" },
    { to: "/admin/donations", label: "Donations" },
    { to: "/admin/requests", label: "Requests" },
    { to: "/admin/audit", label: "Audit Log" },
    { to: "/impact", label: "Impact" },
    { to: "/profile", label: "My Profile" },
  ],
};

const linkClass = (isActive: boolean): string =>
  `rounded-lg px-3 py-2 text-sm transition ${
    isActive
      ? "bg-brand-50 font-medium text-brand-700"
      : "text-ink-600 hover:bg-ink-100 hover:text-ink-900"
  }`;

const isRoot = (to: string): boolean =>
  to === "/donor" || to === "/charity" || to === "/admin";

export const Layout = () => {
  const { user, logout, refreshProfile } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // المنيو بتتقفل لوحدها مع أي تنقل
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // من غير سكرول للصفحة اللي ورا المنيو على الموبايل
  useEffect(() => {
    if (!menuOpen) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  if (!user) return null;

  const items = links[user.role];
  const displayName =
    user.organizationName ?? `${user.firstName} ${user.lastName}`;

  const signOut = () => {
    setMenuOpen(false);
    void logout();
    navigate("/login");
  };

  const navigation = (onNavigate?: () => void) => (
    <nav className="flex flex-col gap-1">
      {items.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={isRoot(link.to)}
          onClick={onNavigate}
          className={({ isActive }) => linkClass(isActive)}
        >
          {t(link.label)}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* شريط الموبايل */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-ink-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <button
          type="button"
          aria-label={t("Open menu")}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className="rounded-lg border border-slate-200 p-2 text-slate-600"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-700"><Leaf className="h-4 w-4" /></span>
        <p className="truncate text-sm font-semibold">Smart Food Rescue</p>

        <div className="ms-auto">
          <NotificationBell />
        </div>
      </header>

      {/* منيو الموبايل */}
      {menuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setMenuOpen(false)}
            aria-hidden
          />

          <div className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col border-e border-ink-200 bg-white shadow-xl">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Leaf className="h-5 w-5" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  Smart Food Rescue
                </p>
                <p className="text-xs text-slate-500">
                  {t(`${user.role} account`)}
                </p>
              </div>
              <button
                type="button"
                aria-label={t("Close menu")}
                onClick={() => setMenuOpen(false)}
                className="ms-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3">
              {navigation(() => setMenuOpen(false))}
            </div>

            <div className="border-t border-slate-200 px-4 py-3">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
              <LanguageToggle className="mt-2 w-full justify-center" />
              <button
                type="button"
                className="btn-ghost mt-2 w-full"
                onClick={signOut}
              >
                {t("Sign out")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* سايدبار الديسكتوب */}
      <aside className="hidden shrink-0 border-e border-ink-200 bg-white lg:flex lg:w-[248px] lg:flex-col">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
            <Leaf className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight tracking-tight">
              Smart Food Rescue
            </p>
            <p className="truncate text-xs text-ink-500">
              {t(`${user.role} account`)}
            </p>
          </div>
        </div>

        <div className="px-3 pb-3">{navigation()}</div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 hidden items-center justify-between border-b border-ink-200 bg-white/90 px-6 py-3 backdrop-blur lg:flex">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink-200 bg-ink-100 text-xs font-semibold uppercase text-ink-600">
              {displayName.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <NotificationBell />
            <button type="button" className="btn-ghost" onClick={signOut}>
              {t("Sign out")}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-7">
          {user.role === "Charity" && user.verificationStatus !== "Approved" ? (
            <div className="mb-5 rounded-xl border border-warn-100 bg-warn-50 px-4 py-3 text-sm text-warn-700">
              <p className="font-medium">
                {user.verificationStatus === "Rejected"
                  ? t("Your charity account was rejected by the admin.")
                  : t("Your charity account is waiting for admin approval.")}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  "You can browse food, but requesting food and AI matching stay locked until the admin approves the account.",
                )}
                {user.verificationNote
                  ? ` ${t("Note")}: ${user.verificationNote}`
                  : ""}
              </p>
              <button
                type="button"
                className="mt-2 text-xs font-medium underline"
                onClick={() => void refreshProfile()}
              >
                {t("Check status again")}
              </button>
            </div>
          ) : null}
          <EmailVerifyBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
};
