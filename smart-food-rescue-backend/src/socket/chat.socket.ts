import type { Server as SocketServer, Socket } from "socket.io";
import { Types } from "mongoose";
import {
  announceMessage,
  createMessage,
  loadChatRequest,
  markRequestRead,
  unreadCount,
} from "../Modules/Chat/chat.service";
import { RoleEnum } from "../Utils/enums/user.enum";
import { BadRequestsExceptions } from "../Utils/response/error.response";
import {
  broadcastRead,
  requestRoom,
  toMessagePayload,
  userRoom,
} from "./chat.events";

export interface IChatSocketData {
  userId: string;
  role: RoleEnum;
}

// حد بسيط للرسايل من نفس السوكيت: 30 رسالة في الدقيقة
const THROTTLE_WINDOW_MS = 60_000;
const THROTTLE_MAX = 30;

type Ack = ((value: unknown) => void) | undefined;

const payloadOf = (payload: unknown): Record<string, unknown> => {
  if (typeof payload === "string") return { requestId: payload };
  if (payload && typeof payload === "object")
    return payload as Record<string, unknown>;
  return {};
};

const readRequestId = (payload: unknown): string => {
  const value = payloadOf(payload).requestId;

  if (typeof value !== "string" || !/^[0-9a-fA-F]{24}$/.test(value))
    throw new BadRequestsExceptions("Invalid ID format");

  return value;
};

const userOf = (socket: Socket): { _id: Types.ObjectId; role: RoleEnum } => {
  const data = socket.data as IChatSocketData;

  return { _id: new Types.ObjectId(data.userId), role: data.role };
};

const fail = (socket: Socket, ack: Ack, error: unknown): void => {
  const message =
    error instanceof Error ? error.message : "something went wrong";

  // الخطأ بيرجع في الـ ack (لو العميل بيستنى) وفي حدث chat:error كمان
  if (ack) ack({ ok: false, message });
  socket.emit("chat:error", { message });
};

// كل سوكيت متصل بيدخل غرفته الشخصية، وبعدها غرفة كل طلب بيفتحه
export const registerChatSocket = (
  io: SocketServer,
  socket: Socket,
): void => {
  const data = socket.data as IChatSocketData;

  void socket.join(userRoom(data.userId));

  const recent: number[] = [];

  const throttled = (): boolean => {
    const now = Date.now();

    while (recent.length > 0 && now - (recent[0] as number) > THROTTLE_WINDOW_MS)
      recent.shift();

    if (recent.length >= THROTTLE_MAX) return true;

    recent.push(now);
    return false;
  };

  socket.on(
    "chat:join",
    async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        const requestId = readRequestId(payload);
        const request = await loadChatRequest(requestId, userOf(socket));

        await socket.join(requestRoom(requestId));

        const unread = await unreadCount(userOf(socket)._id, request._id);

        ack?.({ ok: true, requestId, unread, status: request.status });
      } catch (error) {
        fail(socket, ack, error);
      }
    },
  );

  socket.on(
    "chat:message",
    async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        if (throttled())
          throw new BadRequestsExceptions(
            "You are sending messages too fast",
          );

        const requestId = readRequestId(payload);
        const body = payloadOf(payload).body;
        const sender = userOf(socket);
        const request = await loadChatRequest(requestId, sender);

        const message = await createMessage({ request, sender, body: body as string });

        await announceMessage(message, request, io);

        ack?.({ ok: true, message: toMessagePayload(message) });
      } catch (error) {
        fail(socket, ack, error);
      }
    },
  );

  socket.on(
    "chat:read",
    async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        const requestId = readRequestId(payload);
        const request = await loadChatRequest(requestId, userOf(socket));

        const marked = await markRequestRead(userOf(socket)._id, request._id);

        broadcastRead(io, request._id.toString(), data.userId);

        ack?.({ ok: true, marked });
      } catch (error) {
        fail(socket, ack, error);
      }
    },
  );

  // "بيكتب دلوقتي" للطرف التاني في نفس الطلب.
  // بنتحقق إن اللي بيبعت طرف في الطلب زي أي حدث تاني، وإلا أي مستخدم
  // يقدر يبعت مؤشر كتابة لطلب مش بتاعه
  socket.on("chat:typing", async (payload: unknown) => {
    try {
      const requestId = readRequestId(payload);

      await loadChatRequest(requestId, userOf(socket));

      socket
        .to(requestRoom(requestId))
        .emit("chat:typing", { requestId, userId: data.userId });
    } catch {
      // مؤشر الكتابة مش مهم: أي خطأ هنا بيتجاهل
    }
  });
};
