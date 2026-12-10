import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { NotificationBell } from "./NotificationBell";
import { LanguageToggle } from "./LanguageToggle";
import { useI18n } from "../lib/i18n";
import { EmailVerifyBanner } from "./EmailVerifyBanner";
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
  `rounded-lg px-3 py-2 text-sm ${
    isActive
      ? "bg-brand-50 font-medium text-brand-700"
      : "text-slate-600 hover:bg-slate-100"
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
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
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

        <img src="/leaf.svg" alt="" className="h-6 w-6" />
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

          <div className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
              <img src="/leaf.svg" alt="" className="h-7 w-7" />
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
      <aside className="hidden border-e border-slate-200 bg-white lg:flex lg:w-64 lg:flex-col">
        <div className="flex items-center gap-2 px-5 py-4">
          <img src="/leaf.svg" alt="" className="h-7 w-7" />
          <div>
            <p className="text-sm font-semibold leading-tight">
              Smart Food Rescue
            </p>
            <p className="text-xs text-slate-500">
              {t(`${user.role} account`)}
            </p>
          </div>
        </div>

        <div className="px-3 pb-3">{navigation()}</div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="hidden items-center justify-between border-b border-slate-200 bg-white px-5 py-3 lg:flex">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{displayName}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <NotificationBell />
            <button type="button" className="btn-ghost" onClick={signOut}>
              {t("Sign out")}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-5">
          {user.role === "Charity" && user.verificationStatus !== "Approved" ? (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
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
