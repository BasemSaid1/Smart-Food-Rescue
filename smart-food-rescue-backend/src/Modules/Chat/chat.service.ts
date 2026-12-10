import { Request, Response } from "express";
import { Types } from "mongoose";
import type { Server as SocketServer } from "socket.io";
import { IChatParamsDTO, IListChatDTO, ISendMessageDTO } from "./chat.dto";
import {
  ChatMessageModel,
  HChatMessageDocument,
  IChatMessage,
} from "../../DB/Models/message.model";
import { RequestModel } from "../../DB/Models/request.model";
import { RequestStatusEnum } from "../../Utils/enums/donation.enum";
import { RoleEnum } from "../../Utils/enums/user.enum";
import {
  BadRequestsExceptions,
  ForbiddenExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { getIO } from "../../socket/io.registry";
import {
  broadcastMessage,
  broadcastRead,
  broadcastUnread,
  toMessagePayload,
} from "../../socket/chat.events";

export const MAX_MESSAGE_LENGTH = 1000;
export const DEFAULT_PAGE = 30;

// الشات شغال طول ما الطلب مفتوح. بعد التسليم أو الإلغاء بيقفل،
// والتاريخ القديم بيفضل مقروء للطرفين.
const OPEN_STATUSES: RequestStatusEnum[] = [
  RequestStatusEnum.Pending,
  RequestStatusEnum.Accepted,
  RequestStatusEnum.PickedUp,
];

export interface IChatRequest {
  _id: Types.ObjectId;
  donorId: Types.ObjectId;
  charityId: Types.ObjectId;
  status: RequestStatusEnum;
}

export interface IChatUser {
  _id: Types.ObjectId;
  role: RoleEnum;
}

export const isChatParticipant = (
  request: { donorId: Types.ObjectId; charityId: Types.ObjectId },
  userId: Types.ObjectId,
): boolean =>
  request.donorId.equals(userId) || request.charityId.equals(userId);

// الشات بين طرفي الطلب بس. الأدمن مش طرف فيه.
export const assertChatParticipant = (
  request: { donorId: Types.ObjectId; charityId: Types.ObjectId },
  userId: Types.ObjectId,
): void => {
  if (!isChatParticipant(request, userId))
    throw new ForbiddenExceptions("Not authorized to access this request");
};

export const assertChatOpen = (request: {
  status: RequestStatusEnum;
}): void => {
  if (!OPEN_STATUSES.includes(request.status))
    throw new BadRequestsExceptions(
      "This request is closed, you can't send new messages",
    );
};

// نفس التحقق في الـ REST وفي السوكيت
export const cleanMessageBody = (body: unknown): string => {
  if (typeof body !== "string")
    throw new BadRequestsExceptions("Message must be Required");

  const trimmed = body.trim();

  if (!trimmed) throw new BadRequestsExceptions("Message must be Required");

  if (trimmed.length > MAX_MESSAGE_LENGTH)
    throw new BadRequestsExceptions(
      "Message must be at most 1000 characters",
    );

  return trimmed;
};

export const loadChatRequest = async (
  requestId: string,
  user: { _id: Types.ObjectId },
): Promise<IChatRequest> => {
  const request = await RequestModel.findById(requestId)
    .select("donorId charityId status")
    .lean();

  if (!request) throw new NotFoundExceptions("Request Not Found");

  assertChatParticipant(request, user._id);

  return request as IChatRequest;
};

export const createMessage = async ({
  request,
  sender,
  body,
}: {
  request: IChatRequest;
  sender: IChatUser;
  body: string;
}): Promise<HChatMessageDocument> => {
  const text = cleanMessageBody(body);

  // القفل بيتفحص تاني وقت الإرسال نفسه، مش بس وقت فتح الشات
  assertChatOpen(request);

  return ChatMessageModel.create({
    requestId: request._id,
    donorId: request.donorId,
    charityId: request.charityId,
    senderId: sender._id,
    senderRole: sender.role,
    body: text,
  });
};

export const unreadCount = async (
  userId: Types.ObjectId,
  requestId: Types.ObjectId,
): Promise<number> =>
  ChatMessageModel.countDocuments({
    requestId,
    senderId: { $ne: userId },
    readAt: { $exists: false },
  });

// عدد غير المقروء لكل طلب في قائمة واحدة (للطلبات والتفاصيل)
export const unreadByRequest = async (
  userId: Types.ObjectId,
  requestIds: Types.ObjectId[],
): Promise<Map<string, number>> => {
  if (requestIds.length === 0) return new Map();

  const rows = await ChatMessageModel.aggregate<{
    _id: Types.ObjectId;
    count: number;
  }>([
    {
      $match: {
        requestId: { $in: requestIds },
        senderId: { $ne: userId },
        readAt: { $exists: false },
      },
    },
    { $group: { _id: "$requestId", count: { $sum: 1 } } },
  ]);

  return new Map(rows.map((row) => [row._id.toString(), row.count]));
};

export const markRequestRead = async (
  userId: Types.ObjectId,
  requestId: Types.ObjectId,
): Promise<number> => {
  const result = await ChatMessageModel.updateMany(
    { requestId, senderId: { $ne: userId }, readAt: { $exists: false } },
    { $set: { readAt: new Date() } },
  );

  return result.modifiedCount;
};

// بعد حفظ أي رسالة: بث للسوكيتس + عدّاد غير المقروء للطرف التاني
export const announceMessage = async (
  message: HChatMessageDocument,
  request: IChatRequest,
  // السوكيت بيبعت الـ io بتاعه، ومسار REST بياخد المسجل في io.registry
  io: SocketServer | null = getIO(),
): Promise<void> => {
  broadcastMessage(io, message);

  const recipientId = message.senderId.equals(request.donorId)
    ? request.charityId
    : request.donorId;

  const unread = await unreadCount(recipientId, request._id);

  broadcastUnread(io, recipientId.toString(), request._id.toString(), unread);
};

class ChatService {
  constructor() {}

  listMessages = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IChatParamsDTO = req.params as { requestId: string };
    const query = req.query as unknown as {
      before?: string;
      limit?: string | number;
    };

    const request = await loadChatRequest(requestId, req.user!);

    const limit = Number(query.limit) || DEFAULT_PAGE;
    const before = query.before ? new Date(query.before) : null;

    // بنجيب واحد زيادة عشان نعرف فيه رسايل أقدم ولا لأ
    const rows = await ChatMessageModel.find({
      requestId: request._id,
      ...(before && Number.isFinite(before.getTime())
        ? { createdAt: { $lt: before } }
        : {}),
    })
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = rows.length > limit;
    const messages = rows.slice(0, limit).reverse();

    const unread = await unreadCount(req.user!._id, request._id);

    return res.status(200).json({
      status: "success",
      message: "Messages Retrieved Successfully",
      data: {
        messages,
        hasMore,
        unread,
        status: request.status,
        canSend: OPEN_STATUSES.includes(request.status),
      },
    });
  };

  sendMessage = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IChatParamsDTO = req.params as { requestId: string };
    const { body }: ISendMessageDTO = req.body as ISendMessageDTO;

    const request = await loadChatRequest(requestId, req.user!);

    const message = await createMessage({
      request,
      sender: req.user!,
      body,
    });

    await announceMessage(message, request);

    return res.status(201).json({
      status: "success",
      message: "Message Sent Successfully",
      data: { message: toMessagePayload(message) },
    });
  };

  markRead = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IChatParamsDTO = req.params as { requestId: string };

    const request = await loadChatRequest(requestId, req.user!);

    const marked = await markRequestRead(req.user!._id, request._id);

    broadcastRead(getIO(), request._id.toString(), req.user!._id.toString());

    return res.status(200).json({
      status: "success",
      message: "Messages Marked As Read",
      data: { marked },
    });
  };

  // إجمالي غير المقروء لكل طلبات المستخدم: للجرس/الشارة في القائمة
  unreadSummary = async (req: Request, res: Response): Promise<Response> => {
    const requests = await RequestModel.find({
      $or: [{ donorId: req.user!._id }, { charityId: req.user!._id }],
    })
      .select("_id")
      .lean();

    const byRequest = await unreadByRequest(
      req.user!._id,
      requests.map((request) => request._id),
    );

    const byRequestObject = Object.fromEntries(byRequest);
    const total = [...byRequest.values()].reduce(
      (sum, count) => sum + count,
      0,
    );

    return res.status(200).json({
      status: "success",
      message: "Unread Messages Retrieved Successfully",
      data: { unread: total, byRequest: byRequestObject },
    });
  };
}

export default new ChatService();
