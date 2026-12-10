import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { getChatSocket } from "../lib/socket";
import { formatDateTime } from "../lib/format";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import type { ChatMessage } from "../types";

interface IRequestChatProps {
  requestId: string;
  // اسم الطرف التاني: الجمعية عند المتبرع، والمتبرع عند الجمعية
  otherName: string;
  unread?: number;
  canSend?: boolean;
}

// شات قصير على الطلب نفسه: تأكيد ميعاد الاستلام والوصول.
// التاريخ من الـ REST، والرسايل الجديدة من socket.io
export const RequestChat = ({
  requestId,
  otherName,
  unread = 0,
  canSend = true,
}: IRequestChatProps) => {
  const { t } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [badge, setBadge] = useState(unread);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBadge(unread);
  }, [unread]);

  const append = useCallback((message: ChatMessage) => {
    setMessages((current) =>
      current.some((item) => item._id === message._id)
        ? current
        : [...current, message],
    );
  }, []);

  // فتح الشات: بنجيب التاريخ وبنعلّم المقروء
  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api<{ messages: ChatMessage[]; unread: number }>(
          `/chats/${requestId}`,
        );

        if (cancelled) return;

        setMessages(response.data.messages);
        setBadge(0);

        if (response.data.unread > 0)
          await api(`/chats/${requestId}/read`, { method: "PATCH" });
      } catch (caught) {
        if (!cancelled) setError(errorMessage(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [open, requestId]);

  // الرسايل اللحظية
  useEffect(() => {
    if (!open) return;

    const socket = getChatSocket();

    const join = () => {
      socket.emit("chat:join", { requestId });
    };

    const onMessage = (message: ChatMessage) => {
      if (message?.requestId !== requestId) return;
      append(message);
    };

    const onUnread = (payload: { requestId?: string; unread?: number }) => {
      if (payload?.requestId !== requestId) return;
      setBadge(payload.unread ?? 0);
    };

    const onError = (payload: { message?: string }) => {
      setError(payload?.message ?? "Something went wrong");
    };

    socket.on("connect", join);
    socket.on("chat:message", onMessage);
    socket.on("chat:unread", onUnread);
    socket.on("chat:error", onError);

    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.off("connect", join);
      socket.off("chat:message", onMessage);
      socket.off("chat:unread", onUnread);
      socket.off("chat:error", onError);
    };
  }, [open, requestId, append]);

  useEffect(() => {
    if (open) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages, open]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();

    const body = text.trim();
    if (!body || sending) return;

    setSending(true);
    setError("");

    const socket = getChatSocket();

    try {
      if (socket.connected) {
        // الطريق السريع: سوكيت مع تأكيد إن الرسالة اتحفظت
        await new Promise<void>((resolve, reject) => {
          socket.emit(
            "chat:message",
            { requestId, body },
            (answer: { ok?: boolean; message?: string }) => {
              if (answer?.ok) resolve();
              else reject(new Error(answer?.message ?? "Message not sent"));
            },
          );
        });
      } else {
        // السوكيت مقفول: نفس الرسالة بتروح على REST
        const response = await api<{ message: ChatMessage }>(
          `/chats/${requestId}`,
          { method: "POST", body: { body } },
        );

        append(response.data.message);
      }

      setText("");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-slate-700"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="flex items-center gap-2">
          <span>{t("Messages")}</span>
          {badge > 0 ? (
            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs text-white">
              {badge}
            </span>
          ) : null}
        </span>
        <span className="text-xs text-slate-400">
          {open ? t("Hide messages") : t("Open messages")}
        </span>
      </button>

      {open ? (
        <div className="border-t border-slate-200 px-3 py-3">
          <p className="text-xs text-slate-500">
            {t("Messages are only between you and {name}.", {
              name: otherName,
            })}
          </p>

          {error ? <p className="mt-2 text-xs text-danger-600">{error}</p> : null}

          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {loading ? (
              <p className="text-xs text-slate-400">{t("Loading...")}</p>
            ) : null}

            {!loading && messages.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t("No messages yet. Say hello and confirm the pickup.")}
              </p>
            ) : null}

            {messages.map((message) => {
              const mine = message.senderId === user?._id;

              return (
                <div
                  key={message._id}
                  className={`flex ${mine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                      mine
                        ? "bg-brand-600 text-white"
                        : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">
                      {message.body}
                    </p>
                    <p
                      className={`mt-1 text-[10px] ${
                        mine ? "text-white/70" : "text-slate-500"
                      }`}
                    >
                      {formatDateTime(message.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}

            <div ref={bottom} />
          </div>

          {canSend ? (
            <form onSubmit={send} className="mt-2 flex items-end gap-2">
              <input
                className="input"
                value={text}
                maxLength={1000}
                placeholder={t("Write a message")}
                onChange={(event) => setText(event.target.value)}
              />
              <button
                className="btn-primary"
                type="submit"
                disabled={sending || !text.trim()}
              >
                {sending ? t("Sending...") : t("Send")}
              </button>
            </form>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              {t("This request is closed, you can't send new messages")}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};
