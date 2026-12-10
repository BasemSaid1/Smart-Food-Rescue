import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { User, VerificationStatus } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { formatDate, personName } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

const verificationColors: Record<VerificationStatus, string> = {
  Pending: "bg-warn-100 text-warn-700",
  Approved: "bg-brand-100 text-brand-700",
  Rejected: "bg-danger-50 text-danger-700",
};

export const AdminUsers = () => {
  const { t } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState("");
  const [verification, setVerification] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (role) params.set("role", role);
      if (verification) params.set("verificationStatus", verification);
      if (query) params.set("q", query);
      const response = await api<{ users: User[] }>(
        `/admin/users?${params.toString()}`,
      );
      setUsers(response.data.users);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [role, verification, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (user: User) => {
    setError("");
    try {
      await api(`/admin/users/${user._id}/${user.blockedAt ? "unblock" : "block"}`, {
        method: "PATCH",
      });
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  // توثيق أو رفض حساب جمعية
  const updateVerification = async (
    user: User,
    status: "Approved" | "Rejected",
  ) => {
    setError("");
    try {
      await api(`/admin/users/${user._id}/verification`, {
        method: "PATCH",
        body: { status },
      });
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("Users")}</h1>
        <p className="text-sm text-slate-500">
          {t(
            "Donors, charities and admins on the platform. Charities need approval before they can request food.",
          )}
        </p>
      </div>

      <div className="card grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">{t("Search")}</label>
          <input
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("name or email")}
          />
        </div>
        <div>
          <label className="label">{t("Role")}</label>
          <select
            className="input"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="">{t("All")}</option>
            <option value="Donor">{t("Donor")}</option>
            <option value="Charity">{t("Charity")}</option>
            <option value="Admin">{t("Admin")}</option>
          </select>
        </div>
        <div>
          <label className="label">{t("Charity verification")}</label>
          <select
            className="input"
            value={verification}
            onChange={(event) => setVerification(event.target.value)}
          >
            <option value="">{t("All")}</option>
            <option value="Pending">{t("Pending")}</option>
            <option value="Approved">{t("Approved")}</option>
            <option value="Rejected">{t("Rejected")}</option>
          </select>
        </div>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-start text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t("Name")}</th>
              <th className="px-4 py-3">{t("Role")}</th>
              <th className="px-4 py-3">{t("Joined")}</th>
              <th className="px-4 py-3">{t("Verification")}</th>
              <th className="px-4 py-3">{t("Status")}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((user) => (
              <tr key={user._id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{personName(user)}</p>
                  <p className="text-xs text-slate-500">{user.email}</p>
                </td>
                <td className="px-4 py-3">{t(user.role)}</td>
                <td className="px-4 py-3">{formatDate(user.createdAt)}</td>
                <td className="px-4 py-3">
                  {user.role === "Charity" ? (
                    <div className="space-y-1">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs ${
                          verificationColors[
                            user.verificationStatus ?? "Pending"
                          ]
                        }`}
                      >
                        {t(user.verificationStatus ?? "Pending")}
                      </span>
                      {user.acceptedCategories?.length ? (
                        <p className="text-xs text-slate-500">
                          {user.acceptedCategories.join(", ")}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">-</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {user.blockedAt ? (
                    <span className="rounded-full bg-danger-50 px-2 py-0.5 text-xs text-danger-700">
                      {t("Blocked")}
                    </span>
                  ) : (
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-700">
                      {t("Active")}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-end">
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    {user.role === "Charity" ? (
                      <>
                        {user.verificationStatus !== "Approved" ? (
                          <button
                            className="text-xs text-brand-700 hover:underline"
                            onClick={() =>
                              void updateVerification(user, "Approved")
                            }
                          >
                            {t("Approve")}
                          </button>
                        ) : null}
                        {user.verificationStatus !== "Rejected" ? (
                          <button
                            className="text-xs text-danger-700 hover:underline"
                            onClick={() =>
                              void updateVerification(user, "Rejected")
                            }
                          >
                            {t("Reject")}
                          </button>
                        ) : null}
                      </>
                    ) : null}
                    {user.role === "Admin" ? null : (
                      <button
                        className="text-xs text-brand-700 hover:underline"
                        onClick={() => void toggle(user)}
                      >
                        {user.blockedAt ? t("Unblock") : t("Block")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
