import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  SectionCard,
  SkeletonList,
} from "../../components/ui";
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
    <div className="space-y-5">
      <PageHeader
        title={t("Audit Log")}
        description={t("Every sensitive action with who did it and when.")}
        actions={
          <div>
            <label className="label" htmlFor="audit-action">
              {t("Action")}
            </label>
            <select
              id="audit-action"
              className="input w-56"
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
        }
      />

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <SkeletonList rows={2} /> : null}

      {!loading && logs.length === 0 ? (
        <EmptyState
          title={t("No audit events yet")}
          hint={t("Sensitive actions will show up here.")}
        />
      ) : null}

      {!loading && logs.length > 0 ? (
        <SectionCard>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-3 py-2 text-start">{t("Action")}</th>
                  <th className="px-3 py-2 text-start">{t("By")}</th>
                  <th className="px-3 py-2 text-start">{t("Entity")}</th>
                  <th className="px-3 py-2 text-start">{t("Details")}</th>
                  <th className="px-3 py-2 text-start">{t("When")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {logs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-3 py-3 font-medium text-ink-900">
                      {t(log.action)}
                    </td>
                    <td className="px-3 py-3 text-ink-600">
                      {actorName(log)}
                    </td>
                    <td className="px-3 py-3 text-ink-500">
                      {t(log.entityType)}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-500">
                      {log.meta && Object.keys(log.meta).length > 0
                        ? Object.entries(log.meta)
                            .map(([key, value]) => `${key}: ${String(value)}`)
                            .join(" · ")
                        : "-"}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-500">
                      {formatDate(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-ink-500">
          {t("Page")} {page} {t("of")} {pages} · {total}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost btn-sm"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            {t("Previous")}
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm"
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
