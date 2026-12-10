import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { api, errorMessage } from "../lib/api";
import { getChatSocket } from "../lib/socket";
import { dayKey, daySeparator, timeLabel } from "../lib/dates";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import type { ChatMessage, Role } from "../types";

// رسالة محلية قبل ما السيرفر يأكدها: sending ثم sent أو failed
type MessageState = "sent" | "sending" | "failed";

interface ILocalMessage extends ChatMessage {
  state?: MessageState;
}

interface IRequestChatProps {
  requestId: string;
  // اسم الطرف التاني: الجمعية عند المتبرع، والمتبرع عند الجمعية
  otherName: string;
  // نوع الطرف التاني، بيظهر في هيدر المحادثة
  otherRole?: Role;
  unread?: number;
  canSend?: boolean;
}

const ChatIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-3.4-.6L3 21l1.7-4.6a8.4 8.4 0 0 1-.7-3.4 8.4 8.4 0 0 1 8.4-8.4h.6a8.4 8.4 0 0 1 8 8Z" />
  </svg>
);

const CloseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    className="h-4 w-4"
    aria-hidden="true"
  >
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

const initialOf = (value: string): string =>
  (value.trim()[0] ?? "?").toUpperCase();

// ===== نافذة المحادثة =====
const ChatWindow = ({
  requestId,
  otherName,
  otherRole,
  canSend,
  onClose,
  onRead,
}: {
  requestId: string;
  otherName: string;
  otherRole?: Role;
  canSend: boolean;
  onClose: () => void;
  onRead: () => void;
}) => {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const socket = getChatSocket();

  const [messages, setMessages] = useState<ILocalMessage[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(socket.connected);
  const [typing, setTyping] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>();
  const lastTypingSent = useRef(0);
  const counter = useRef(0);

  const myId = user?._id ?? "";

  const scrollToBottom = useCallback((smooth: boolean) => {
    const list = listRef.current;
    if (!list) return;

    list.scrollTo({
      top: list.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  }, []);

  // بنحتفظ بالرسايل مرتبة بالوقت، وأي رسالة بتوصل مرتين (REST + سوكيت)
  // بتتسجل مرة واحدة بمفتاح الـ _id
  const upsert = useCallback((incoming: ChatMessage, replaceId?: string) => {
    setMessages((current) => {
      const next = replaceId
        ? current.filter((item) => item._id !== replaceId)
        : current;

      if (next.some((item) => item._id === incoming._id)) return next;

      // نفس الرسالة وصلت من السوكيت قبل ما الـ ack يرجع: بنستبدل المؤقتة
      const pending = next.findIndex(
        (item) =>
          item.state !== "sent" &&
          item.senderId === incoming.senderId &&
          item.body === incoming.body,
      );

      if (pending >= 0) {
        const replaced = [...next];
        replaced[pending] = { ...incoming, state: "sent" };
        return replaced;
      }

      return [...next, { ...incoming, state: "sent" }];
    });
  }, []);

  // فتح المحادثة: التاريخ من REST + تعليم المقروء
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    api<{ messages: ChatMessage[]; unread?: number }>(`/chats/${requestId}`)
      .then(async (response) => {
        if (cancelled) return;

        setMessages(
          response.data.messages.map((message) => ({
            ...message,
            state: "sent" as MessageState,
          })),
        );

        const unread = response.data.unread ?? 0;

        if (unread > 0) {
          await api(`/chats/${requestId}/read`, { method: "PATCH" }).catch(
            () => undefined,
          );
        }

        onRead();
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [requestId, onRead]);

  // السوكيت: انضمام للغرفة، رسايل لحظية، قراءة، مؤشر كتابة
  useEffect(() => {
    const join = () => {
      setConnected(true);
      socket.emit("chat:join", { requestId }, () => undefined);
    };

    const onConnect = () => join();
    const onDisconnect = () => setConnected(false);

    const onMessage = (incoming: ChatMessage) => {
      if (!incoming || incoming.requestId !== requestId) return;

      upsert(incoming);

      // الرسالة جاية من الطرف التاني وأنا فاتح المحادثة: بتتقري على طول
      if (incoming.senderId !== myId) {
        void api(`/chats/${requestId}/read`, { method: "PATCH" }).catch(
          () => undefined,
        );
      }
    };

    const onReadEvent = (payload: { readerId?: string; at?: string }) => {
      if (!payload?.readerId || payload.readerId === myId) return;

      setMessages((current) =>
        current.map((item) =>
          item.senderId === myId && !item.readAt
            ? { ...item, readAt: payload.at ?? new Date().toISOString() }
            : item,
        ),
      );
    };

    const onTyping = (payload: { userId?: string }) => {
      if (!payload?.userId || payload.userId === myId) return;

      setTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 2500);
    };

    const onSocketError = (payload: { message?: string }) => {
      if (payload?.message) setError(payload.message);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("chat:message", onMessage);
    socket.on("chat:read", onReadEvent);
    socket.on("chat:typing", onTyping);
    socket.on("chat:error", onSocketError);

    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("chat:message", onMessage);
      socket.off("chat:read", onReadEvent);
      socket.off("chat:typing", onTyping);
      socket.off("chat:error", onSocketError);

      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [requestId, socket, myId, upsert]);

  // سكرول ذكي: بننزل لآخر رسالة لو أنا تحت أو الرسالة مني،
  // ومش بنسحب المستخدم لو بيراجع رسايل قديمة
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last) return;

    if (atBottom.current || last.senderId === myId) scrollToBottom(true);
  }, [messages, myId, scrollToBottom]);

  useEffect(() => {
    if (!loading) scrollToBottom(false);
  }, [loading, scrollToBottom]);

  // قفل سكرول الصفحة ورا المحادثة + الإغلاق بـ Escape
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKey);
    inputRef.current?.focus();

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const sendBody = async (raw: string) => {
    const body = raw.trim();
    if (!body || sending) return;

    counter.current += 1;
    const localId = `local-${Date.now()}-${counter.current}`;

    const optimistic: ILocalMessage = {
      _id: localId,
      requestId,
      senderId: myId,
      senderRole: (user?.role ?? "Donor") as Role,
      body,
      createdAt: new Date().toISOString(),
      readAt: null,
      state: "sending",
    };

    setMessages((current) => [...current, optimistic]);
    setText("");
    setSending(true);
    setError("");
    atBottom.current = true;
    scrollToBottom(true);

    try {
      if (socket.connected) {
        // الطريق السريع: سوكيت مع تأكيد إن الرسالة اتحفظت
        const saved = await new Promise<ChatMessage>((resolve, reject) => {
          socket.emit(
            "chat:message",
            { requestId, body },
            (answer: { ok?: boolean; message?: ChatMessage | string }) => {
              if (answer?.ok && typeof answer.message !== "string")
                resolve(answer.message as ChatMessage);
              else
                reject(
                  new Error(
                    typeof answer?.message === "string"
                      ? answer.message
                      : "Message could not be sent",
                  ),
                );
            },
          );
        });

        upsert(saved, localId);
      } else {
        // السوكيت مقفول: نفس الرسالة بتروح على REST
        const response = await api<{ message: ChatMessage }>(
          `/chats/${requestId}`,
          { method: "POST", body: { body } },
        );

        upsert(response.data.message, localId);
      }
    } catch (caught) {
      setMessages((current) =>
        current.map((item) =>
          item._id === localId ? { ...item, state: "failed" } : item,
        ),
      );
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  const retry = (message: ILocalMessage) => {
    setMessages((current) => current.filter((item) => item._id !== message._id));
    setError("");
    void sendBody(message.body);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendBody(text);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;

    event.preventDefault();
    void sendBody(text);
  };

  const onTextChange = (value: string) => {
    setText(value);

    const input = inputRef.current;
    if (input) {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 128)}px`;
    }

    // مؤشر "بيكتب" للطرف التاني، مرة كل ثانية ونص بالكتير
    const now = Date.now();
    if (socket.connected && now - lastTypingSent.current > 1500) {
      lastTypingSent.current = now;
      socket.emit("chat:typing", { requestId });
    }
  };

  // فصل الرسايل بالتاريخ
  const rows = useMemo(() => {
    let previousDay = "";

    return messages.map((message) => {
      const key = dayKey(message.createdAt);
      const separator = key !== previousDay ? key : "";
      previousDay = key;

      return { message, separator };
    });
  }, [messages]);

  const otherRoleLabel =
    otherRole === "Charity"
      ? t("Charity account")
      : otherRole === "Donor"
        ? t("Donor account")
        : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink-900/45 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t("Conversation with {name}", { name: otherName })}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(84vh,720px)] sm:max-w-2xl sm:rounded-2xl sm:shadow-xl">
        {/* الهيدر: الطرف التاني ونوعه وحالة الاتصال */}
        <div className="flex items-center gap-3 border-b border-ink-200 px-3 py-2.5 sm:px-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
            {initialOf(otherName)}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-900">
              {otherName}
            </p>
            <p className="truncate text-xs text-ink-500">
              {typing ? t("typing…") : otherRoleLabel || t("Messages")}
            </p>
          </div>

          {!connected ? (
            <span className="hidden rounded-full bg-warn-50 px-2 py-0.5 text-[11px] font-medium text-warn-700 sm:inline">
              {t("Reconnecting...")}
            </span>
          ) : null}

          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close")}
            className="rounded-lg border border-ink-200 p-2 text-ink-500 hover:bg-ink-100"
          >
            <CloseIcon />
          </button>
        </div>

        {!connected ? (
          <p className="bg-warn-50 px-4 py-1.5 text-center text-[11px] text-warn-700">
            {t("Connection lost. We keep retrying in the background.")}
          </p>
        ) : null}

        {/* الرسايل */}
        <div
          ref={listRef}
          onScroll={() => {
            const list = listRef.current;
            if (!list) return;

            atBottom.current =
              list.scrollHeight - list.scrollTop - list.clientHeight < 80;
          }}
          className="chat-scroll flex-1 overflow-y-auto bg-ink-50 px-3 py-4 sm:px-4"
        >
          {loading ? (
            <p className="py-6 text-center text-sm text-ink-500">
              {t("Loading...")}
            </p>
          ) : null}

          {!loading && messages.length === 0 ? (
            <div className="mx-auto max-w-sm rounded-xl border border-dashed border-ink-300 bg-white px-4 py-8 text-center">
              <p className="text-sm font-medium text-ink-700">
                {t("No messages yet")}
              </p>
              <p className="mt-1 text-xs text-ink-500">
                {t(
                  "Say hello and agree on the pickup time with {name}.",
                  { name: otherName },
                )}
              </p>
            </div>
          ) : null}

          <div className="space-y-1.5">
            {rows.map(({ message, separator }) => {
              const mine = message.senderId === myId;

              return (
                <div key={message._id}>
                  {separator ? (
                    <p className="my-3 text-center">
                      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-ink-200">
                        {daySeparator(message.createdAt, lang)}
                      </span>
                    </p>
                  ) : null}

                  <div
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm sm:max-w-[75%] ${
                        mine
                          ? "rounded-ee-md bg-brand-600 text-white"
                          : "rounded-es-md border border-ink-200 bg-white text-ink-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">
                        {message.body}
                      </p>

                      <span
                        className={`mt-1 flex items-center gap-1 text-[10px] ${
                          mine ? "justify-end text-white/70" : "text-ink-400"
                        }`}
                      >
                        <span>{timeLabel(message.createdAt, lang)}</span>

                        {mine && message.state === "sending" ? (
                          <span>{t("Sending...")}</span>
                        ) : null}

                        {mine && message.state === "sent" ? (
                          <span
                            aria-label={message.readAt ? t("Read") : t("Sent")}
                            title={message.readAt ? t("Read") : t("Sent")}
                          >
                            {message.readAt ? "✓✓" : "✓"}
                          </span>
                        ) : null}

                        {message.state === "failed" ? (
                          <button
                            type="button"
                            onClick={() => retry(message)}
                            className="font-semibold underline"
                          >
                            {t("Retry")}
                          </button>
                        ) : null}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="border-t border-danger-100 bg-danger-50 px-4 py-2 text-xs text-danger-700"
          >
            {error}
          </p>
        ) : null}

        {/* كتابة الرسالة */}
        {canSend ? (
          <form
            onSubmit={submit}
            className="border-t border-ink-200 bg-white px-2 py-2 sm:px-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                className="input max-h-32 min-h-[40px] resize-none py-2"
                value={text}
                maxLength={1000}
                placeholder={t("Write a message")}
                onChange={(event) => onTextChange(event.target.value)}
                onKeyDown={onKeyDown}
                aria-label={t("Write a message")}
              />
              <button
                type="submit"
                className="btn-primary h-10 shrink-0"
                disabled={!text.trim() || sending}
              >
                {sending ? t("Sending...") : t("Send")}
              </button>
            </div>
            <p className="mt-1 hidden text-[11px] text-ink-400 sm:block">
              {t("Press Enter to send, Shift + Enter for a new line")}
            </p>
          </form>
        ) : (
          <p className="border-t border-ink-200 bg-ink-50 px-4 py-3 text-center text-xs text-ink-500">
            {t("This request is closed, you can't send new messages")}
          </p>
        )}
      </div>
    </div>
  );
};

// ===== زرار المحادثة =====
// بيظهر في كارت الطلب وفي تفاصيل التبرع، وبيفتح المحادثة الخاصة بنفس الطلب
export const RequestChat = ({
  requestId,
  otherName,
  otherRole,
  unread = 0,
  canSend = true,
}: IRequestChatProps) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [badge, setBadge] = useState(unread);

  useEffect(() => {
    setBadge(unread);
  }, [unread]);

  return (
    <>
      <button
        type="button"
        className="btn-ghost"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <ChatIcon />
        <span>{t("Messages")}</span>
        {badge > 0 ? (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-semibold text-white">
            {badge}
          </span>
        ) : null}
      </button>

      {open ? (
        <ChatWindow
          requestId={requestId}
          otherName={otherName}
          {...(otherRole ? { otherRole } : {})}
          canSend={canSend}
          onClose={() => setOpen(false)}
          onRead={() => setBadge(0)}
        />
      ) : null}
    </>
  );
};
