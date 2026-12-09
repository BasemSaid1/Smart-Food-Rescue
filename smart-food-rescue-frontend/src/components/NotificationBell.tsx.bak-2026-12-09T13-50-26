import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "../lib/api";
import type { Notification } from "../types";
import { formatDateTime } from "../lib/format";

export const NotificationBell = () => {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null);

  const loadUnread = useCallback(async () => {
    try {
      const response = await api<{ unread: number }>("/notifications/unread");
      setUnread(response.data.unread);
    } catch {
      setUnread(0);
    }
  }, []);

  useEffect(() => {
    void loadUnread();
    const timer = setInterval(() => void loadUnread(), 20000);
    return () => clearInterval(timer);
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
        className="relative rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm hover:bg-slate-50"
      >
        Notifications
        {unread > 0 ? (
          <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-semibold text-white">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Notifications</span>
            <button
              type="button"
              className="text-xs text-brand-700 hover:underline"
              onClick={() => void markAll()}
            >
              Mark all read
            </button>
          </div>

          {error ? <p className="text-xs text-red-600">{error}</p> : null}

          {items.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">
              Nothing yet
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-auto">
              {items.map((item) => (
                <li
                  key={item._id}
                  className={`py-2 text-sm ${
                    item.readAt ? "text-slate-500" : "text-slate-800"
                  }`}
                >
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs">{item.body}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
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
