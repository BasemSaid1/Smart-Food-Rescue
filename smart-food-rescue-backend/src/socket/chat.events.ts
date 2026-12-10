import type { Server as SocketServer } from "socket.io";
import type { IChatMessage } from "../DB/Models/message.model";
import type { RoleEnum } from "../Utils/enums/user.enum";

// كل مستخدم ليه غرفة شخصية (عشان عدّاد غير المقروء)،
// وكل طلب ليه غرفة فيها طرفيه
export const userRoom = (userId: string): string => `user:${userId}`;
export const requestRoom = (requestId: string): string => `request:${requestId}`;

export interface IChatMessagePayload {
  _id: string;
  requestId: string;
  senderId: string;
  senderRole: RoleEnum;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export const toMessagePayload = (message: IChatMessage): IChatMessagePayload => ({
  _id: message._id.toString(),
  requestId: message.requestId.toString(),
  senderId: message.senderId.toString(),
  senderRole: message.senderRole,
  body: message.body,
  createdAt: (message.createdAt ?? new Date()).toISOString(),
  readAt: message.readAt ? message.readAt.toISOString() : null,
});

// الرسالة بتوصل لكل اللي فاتحين الشات على الطلب ده
export const broadcastMessage = (
  io: SocketServer | null,
  message: IChatMessage,
): IChatMessagePayload => {
  const payload = toMessagePayload(message);
  io?.to(requestRoom(payload.requestId)).emit("chat:message", payload);
  return payload;
};

// عدّاد غير المقروء بيتبعت لغرفة المستخدم التاني بس
export const broadcastUnread = (
  io: SocketServer | null,
  userId: string,
  requestId: string,
  unread: number,
): void => {
  io?.to(userRoom(userId)).emit("chat:unread", { requestId, unread });
};

export const broadcastRead = (
  io: SocketServer | null,
  requestId: string,
  readerId: string,
): void => {
  io?.to(requestRoom(requestId)).emit("chat:read", {
    requestId,
    readerId,
    at: new Date().toISOString(),
  });
};
