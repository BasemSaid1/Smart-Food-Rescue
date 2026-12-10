import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import type { AuditLogRow } from "../../types";

const ACTIONS = [
  "CHARITY_APPROVED",
  "CHARITY_REJECTED",
  "USER_BLOCKED",
  "USER_UNBLOCKED",
  "PASSWORD_RESET_ISSUED",
  "DONATION_CANCELLED",
  "REQUEST_ACCEPTED",
  "REQUEST_CANCELLED",
  "REQUEST_DELIVERED",
  "PICKUP_SCHEDULED",
  "PICKUP_CONFIRMED",
  "PROOF_UPLOADED",
  "NEED_UPDATED",
];

const PAGE_SIZE = 30;

// سجل الإدارة: كل عملية حساسة، مين عملها وإمتى
export const AdminAudit = () => {
  const { t, formatDate } = useI18n();
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (action) params.set("action", action);

      const response = await api<{ logs: AuditLogRow[]; total: number }>(
        `/admin/audit?${params.toString()}`,
      );
      setLogs(response.data.logs);
      setTotal(response.data.total);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [page, action]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const actorName = (log: AuditLogRow): string => {
    const actor = log.actorId;
    if (!actor) return "-";
    return (
      actor.organizationName ??
      `${actor.firstName ?? ""} ${actor.lastName ?? ""}`.trim()
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t("Audit Log")}</h1>
          <p className="text-sm text-slate-500">
            {t("Every sensitive action with who did it and when.")}
          </p>
        </div>

        <div>
          <label className="label text-xs">{t("Action")}</label>
          <select
            className="input"
            value={action}
            onChange={(event) => {
              setPage(1);
              setAction(event.target.value);
            }}
          >
            <option value="">{t("All")}</option>
            {ACTIONS.map((item) => (
              <option key={item} value={item}>
                {t(item)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && logs.length === 0 ? (
        <EmptyState
          title={t("No audit events yet")}
          hint={t("Sensitive actions will show up here.")}
        />
      ) : null}

      {!loading && logs.length > 0 ? (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-start">{t("Action")}</th>
                <th className="px-4 py-3 text-start">{t("By")}</th>
                <th className="px-4 py-3 text-start">{t("Entity")}</th>
                <th className="px-4 py-3 text-start">{t("Details")}</th>
                <th className="px-4 py-3 text-start">{t("When")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium">{t(log.action)}</td>
                  <td className="px-4 py-3">{actorName(log)}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {t(log.entityType)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {log.meta && Object.keys(log.meta).length > 0
                      ? Object.entries(log.meta)
                          .map(([key, value]) => `${key}: ${String(value)}`)
                          .join(" · ")
                      : "-"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {formatDate(log.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="flex items-center justify-between text-sm">
        <p className="text-slate-500">
          {t("Page")} {page} {t("of")} {pages} · {total}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            {t("Previous")}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={page >= pages}
            onClick={() => setPage((current) => current + 1)}
          >
            {t("Next")}
          </button>
        </div>
      </div>
    </div>
  );
};
