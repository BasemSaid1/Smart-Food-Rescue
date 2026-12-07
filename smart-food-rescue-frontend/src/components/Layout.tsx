import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { NotificationBell } from "./NotificationBell";
import type { Role } from "../types";

const links: Record<Role, Array<{ to: string; label: string }>> = {
  Donor: [
    { to: "/donor", label: "My Donations" },
    { to: "/donor/new", label: "New Donation" },
    { to: "/donor/requests", label: "Incoming Requests" },
  ],
  Charity: [
    { to: "/charity", label: "Browse Food" },
    { to: "/charity/map", label: "Map View" },
    { to: "/charity/recommendations", label: "AI Picks" },
    { to: "/charity/requests", label: "My Requests" },
  ],
  Admin: [
    { to: "/admin", label: "Dashboard" },
    { to: "/admin/users", label: "Users" },
    { to: "/admin/donations", label: "Donations" },
    { to: "/admin/requests", label: "Requests" },
  ],
};

export const Layout = () => {
  const { user, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="lg:flex lg:w-64 lg:flex-col border-b border-slate-200 bg-white lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2 px-5 py-4">
          <img src="/leaf.svg" alt="" className="h-7 w-7" />
          <div>
            <p className="text-sm font-semibold leading-tight">Smart Food Rescue</p>
            <p className="text-xs text-slate-500">{user.role} account</p>
          </div>
        </div>

        <nav className="flex flex-wrap gap-1 px-3 pb-3 lg:flex-col">
          {links[user.role].map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/donor" || link.to === "/charity" || link.to === "/admin"}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm ${
                  isActive
                    ? "bg-brand-50 font-medium text-brand-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
          <div>
            <p className="text-sm font-medium">
              {user.organizationName ?? `${user.firstName} ${user.lastName}`}
            </p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-5 py-6">
          {user.role === "Charity" && user.verificationStatus !== "Approved" ? (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <p className="font-medium">
                {user.verificationStatus === "Rejected"
                  ? "Your charity account was rejected by the admin."
                  : "Your charity account is waiting for admin approval."}
              </p>
              <p className="mt-1 text-xs">
                You can browse food, but requesting food and AI matching stay
                locked until the admin approves the account.
                {user.verificationNote ? ` Note: ${user.verificationNote}` : ""}
              </p>
              <button
                type="button"
                className="mt-2 text-xs font-medium underline"
                onClick={() => void refreshProfile()}
              >
                Check status again
              </button>
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  );
};
