import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE, api, errorMessage } from "../lib/api";
import type { Notification } from "../types";
import { formatDateTime } from "../lib/format";
import { useI18n } from "../lib/i18n";

// لو البث المباشر شغال، السؤال الدوري بيبقى شبكة أمان بس (كل دقيقة ونص).
// لو الاتصال قفل، بنرجع للسؤال العادي كل 20 ثانية مع تهدئة تدريجية.
const POLL_MS = 20000;
const LIVE_POLL_MS = 90000;
const MAX_POLL_MS = 120000;

export const NotificationBell = () => {
  const { t } = useI18n();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  // بيرجع false لو الطلب فشل (الباك إند بيعيد التشغيل مثلًا) بدل ما يمسح العداد
  const loadUnread = useCallback(async (): Promise<boolean> => {
    try {
      const response = await api<{ unread: number }>("/notifications/unread");
      setUnread(response.data.unread);
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let stopped = false;
    let streamOpen = false;

    const delayFor = (ok: boolean): number => {
      const base = streamOpen ? LIVE_POLL_MS : POLL_MS;
      return ok ? base : Math.min(base * 2 ** failures, MAX_POLL_MS);
    };

    const schedule = (delay: number) => {
      if (stopped) return;
      timer = setTimeout(() => void tick(), delay);
    };

    const tick = async () => {
      if (stopped) return;

      // تاب مش ظاهر = مفيش داعي نسأل
      if (document.hidden) {
        schedule(delayFor(true));
        return;
      }

      const ok = await loadUnread();

      failures = ok ? 0 : failures + 1;
      schedule(delayFor(ok));
    };

    // بث مباشر: أي إشعار جديد بيوصل من السيرفر في نفس اللحظة
    let source: EventSource | undefined;

    if (typeof EventSource !== "undefined") {
      source = new EventSource(`${API_BASE}/notifications/stream`, {
        withCredentials: true,
      });

      source.addEventListener("ready", () => {
        streamOpen = true;
        setLive(true);
        failures = 0;
      });

      source.addEventListener("notification", (event) => {
        setUnread((current) => current + 1);

        try {
          const payload = JSON.parse((event as MessageEvent).data) as
            | Notification
            | undefined;
          if (payload?._id) {
            setItems((current) =>
              [payload, ...current.filter((item) => item._id !== payload._id)].slice(
                0,
                10,
              ),
            );
          }
        } catch {
          // الرسالة مش JSON سليم: العداد اتحدّث وده اللي يهم
        }
      });

      // EventSource بيعيد المحاولة لوحده (retry: 5000 من السيرفر)،
      // إحنا بس بنرجّع السؤال الدوري للسرعة العادية
      source.onerror = () => {
        streamOpen = false;
        setLive(false);
      };
    }

    void tick();

    const onVisible = () => {
      if (document.hidden) return;
      failures = 0;
      if (timer) clearTimeout(timer);
      void tick();
    };

    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      source?.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadUnread]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const openPanel = async () => {
    setOpen((value) => !value);
    setError("");
    try {
      const response = await api<{ notifications: Notification[] }>(
        "/notifications?limit=10",
      );
      setItems(response.data.notifications);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const markAll = async () => {
    try {
      await api("/notifications/mark-all-as-read", { method: "PATCH" });
      setUnread(0);
      setItems((current) =>
        current.map((item) => ({ ...item, readAt: new Date().toISOString() })),
      );
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="relative" ref={container}>
      <button
        type="button"
        onClick={() => void openPanel()}
        aria-label={t("Notifications")}
        className="relative flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 py-2 text-xs font-medium text-ink-700 hover:bg-ink-100"
      >
        <span className="flex items-center gap-1.5">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
          <span>{t("Notifications")}</span>
          {live ? (
            <span
              className="h-1.5 w-1.5 rounded-full bg-brand-500"
              title={t("Live: new notifications arrive instantly")}
            />
          ) : null}
        </span>
        {unread > 0 ? (
          <span className="absolute -end-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-600 px-1 text-xs font-semibold text-white">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute end-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-ink-200 bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">{t("Notifications")}</span>
            <button
              type="button"
              className="text-xs text-brand-700 hover:underline"
              onClick={() => void markAll()}
            >
              {t("Mark all as read")}
            </button>
          </div>

          {error ? <p className="text-xs text-danger-600">{error}</p> : null}

          {items.length === 0 ? (
            <p className="py-4 text-center text-sm text-ink-500">
              {t("No notifications yet")}
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-ink-100 overflow-auto">
              {items.map((item) => (
                <li
                  key={item._id}
                  className={`py-2 text-sm ${
                    item.readAt ? "text-ink-500" : "text-ink-800"
                  }`}
                >
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs">{item.body}</p>
                  <p className="mt-1 text-[11px] text-ink-400">
                    {formatDateTime(item.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
};
