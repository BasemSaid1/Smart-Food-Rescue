import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { User, VerificationStatus } from "../../types";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
  SuccessBox,
} from "../../components/ui";
import { formatDate, personName } from "../../lib/format";
import { useI18n } from "../../lib/i18n";

const verificationColors: Record<VerificationStatus, string> = {
  Pending: "bg-warn-100 text-warn-700",
  Approved: "bg-brand-100 text-brand-700",
  Rejected: "bg-danger-50 text-danger-700",
};

// إجراء محتاج تأكيد: بلوك حساب أو رفض جمعية
type PendingAction = {
  user: User;
  kind: "block" | "unblock" | "approve" | "reject";
};

type Translate = (
  text: string,
  vars?: Record<string, string | number>,
) => string;

const actionCopy = (
  action: PendingAction,
  t: Translate,
): { title: string; description: string; confirmLabel: string; danger: boolean } => {
  const name = personName(action.user);

  if (action.kind === "block")
    return {
      title: t("Block this account?"),
      description: t("{name} will not be able to sign in.", { name }),
      confirmLabel: t("Block"),
      danger: true,
    };

  if (action.kind === "unblock")
    return {
      title: t("Unblock this account?"),
      description: t("{name} will be able to sign in again.", { name }),
      confirmLabel: t("Unblock"),
      danger: false,
    };

  if (action.kind === "approve")
    return {
      title: t("Approve this charity?"),
      description: t(
        "{name} will be able to request food and use AI matching.",
        { name },
      ),
      confirmLabel: t("Approve"),
      danger: false,
    };

  return {
    title: t("Reject this charity?"),
    description: t("{name} will not be able to request food.", { name }),
    confirmLabel: t("Reject"),
    danger: true,
  };
};

export const AdminUsers = () => {
  const { t } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState("");
  const [verification, setVerification] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);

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

  const run = async () => {
    if (!pending) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (pending.kind === "block" || pending.kind === "unblock") {
        await api(
          `/admin/users/${pending.user._id}/${
            pending.kind === "block" ? "block" : "unblock"
          }`,
          { method: "PATCH" },
        );
        setNotice(
          pending.kind === "block"
            ? t("Account blocked.")
            : t("Account unblocked."),
        );
      } else {
        await api(`/admin/users/${pending.user._id}/verification`, {
          method: "PATCH",
          body: {
            status: pending.kind === "approve" ? "Approved" : "Rejected",
          },
        });
        setNotice(
          pending.kind === "approve"
            ? t("Charity approved.")
            : t("Charity rejected."),
        );
      }

      setPending(null);
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Users")}
        description={t(
          "Donors, charities and admins on the platform. Charities need approval before they can request food.",
        )}
      />

      <SectionCard title={t("Filter")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="users-search">
              {t("Search")}
            </label>
            <input
              id="users-search"
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("name or email")}
            />
          </div>
          <div>
            <label className="label" htmlFor="users-role">
              {t("Role")}
            </label>
            <select
              id="users-role"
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
            <label className="label" htmlFor="users-verification">
              {t("Charity verification")}
            </label>
            <select
              id="users-verification"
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
      </SectionCard>

      {notice ? <SuccessBox message={notice} /> : null}
      {error ? <ErrorBox message={error} /> : null}
      {loading ? <SkeletonList rows={2} /> : null}

      {!loading && users.length === 0 ? (
        <EmptyState
          title={t("No users match these filters")}
          hint={t("Try a different role or clear the search.")}
        />
      ) : null}

      {!loading && users.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
          <table className="w-full min-w-[720px] text-start text-sm">
            <thead className="bg-ink-50 text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-3 text-start">{t("Name")}</th>
                <th className="px-4 py-3 text-start">{t("Role")}</th>
                <th className="px-4 py-3 text-start">{t("Joined")}</th>
                <th className="px-4 py-3 text-start">{t("Verification")}</th>
                <th className="px-4 py-3 text-start">{t("Status")}</th>
                <th className="px-4 py-3 text-end">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {users.map((user) => (
                <tr key={user._id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink-900">
                      {personName(user)}
                    </p>
                    <p className="text-xs text-ink-500">{user.email}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-700">{t(user.role)}</td>
                  <td className="px-4 py-3 text-ink-600">
                    {formatDate(user.createdAt)}
                  </td>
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
                          <p className="text-xs text-ink-500">
                            {user.acceptedCategories.map((category) => t(category)).join(", ")}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-xs text-ink-400">-</span>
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
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {user.role === "Charity" &&
                      user.verificationStatus !== "Approved" ? (
                        <button
                          type="button"
                          className="btn-soft btn-sm"
                          onClick={() => setPending({ user, kind: "approve" })}
                        >
                          {t("Approve")}
                        </button>
                      ) : null}
                      {user.role === "Charity" &&
                      user.verificationStatus !== "Rejected" ? (
                        <button
                          type="button"
                          className="btn-ghost btn-sm text-danger-700"
                          onClick={() => setPending({ user, kind: "reject" })}
                        >
                          {t("Reject")}
                        </button>
                      ) : null}
                      {user.role === "Admin" ? null : (
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() =>
                            setPending({
                              user,
                              kind: user.blockedAt ? "unblock" : "block",
                            })
                          }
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
      ) : null}

      {pending ? (
        <ConfirmDialog
          title={actionCopy(pending, t).title}
          description={actionCopy(pending, t).description}
          confirmLabel={actionCopy(pending, t).confirmLabel}
          danger={actionCopy(pending, t).danger}
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={() => void run()}
        />
      ) : null}
    </div>
  );
};
