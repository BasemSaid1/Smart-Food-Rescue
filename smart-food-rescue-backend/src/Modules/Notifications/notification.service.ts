import { Request, Response } from "express";
import { parsePagination } from "../../Utils/pagination";
import { INotificationParamsDTO } from "./notification.dto";
import { NotFoundExceptions } from "../../Utils/response/error.response";
import { notificationModel } from "../../DB/Models/notification.model";
import {
  INotificationEvent,
  NOTIFICATION_CHANNEL,
  notificationBus,
} from "../../Utils/notifications/bus";

const HEARTBEAT_MS = 25000;

class NotificationService {
  constructor() {}

  // بث مباشر (SSE): الاتصال بيفضل مفتوح، وأي إشعار جديد للعضو بيوصل في نفس اللحظة.
  // الفرونت بيرجع للـ polling البطيء لو الاتصال قفل.
  stream = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!._id.toString();

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    res.write("retry: 5000\n\n");
    res.write(`event: ready\ndata: {"ok":true}\n\n`);

    const onNotification = (event: INotificationEvent): void => {
      if (event.userId !== userId) return;
      res.write(
        `event: notification\ndata: ${JSON.stringify(event.notification)}\n\n`,
      );
    };

    notificationBus.on(NOTIFICATION_CHANNEL, onNotification);

    // ping دوري عشان الـ proxy ميقفلش الاتصال الساكت
    const heartbeat = setInterval(() => {
      res.write(": ping\n\n");
    }, HEARTBEAT_MS);
    heartbeat.unref?.();

    const close = (): void => {
      clearInterval(heartbeat);
      notificationBus.off(NOTIFICATION_CHANNEL, onNotification);
      if (!res.writableEnded) res.end();
    };

    req.on("close", close);
    req.on("aborted", close);
  };

  listAllNotification = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);
    const unreadOnly = query.unreadOnly === "true";

    const filter = {
      userId: req.user!._id,
      ...(unreadOnly && { readAt: { $exists: false } }),
    };

    const [notifications, total, unread] = await Promise.all([
      notificationModel
        .find(filter)
        .populate("senderId", "firstName lastName organizationName role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      notificationModel.countDocuments(filter),
      notificationModel.countDocuments({
        userId: req.user!._id,
        readAt: { $exists: false },
      }),
    ]);

    return res.status(200).json({
      status: "success",
      message: "Notifications Retrieved Successfully",
      data: { notifications, total, unread, page, limit },
    });
  };

  unreadCount = async (req: Request, res: Response): Promise<Response> => {
    const unread = await notificationModel.countDocuments({
      userId: req.user!._id,
      readAt: { $exists: false },
    });

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: { unread },
    });
  };

  markAsRead = async (req: Request, res: Response): Promise<Response> => {
    const { notificationId }: INotificationParamsDTO = req.params as {
      notificationId: string;
    };

    const notification = await notificationModel.findOneAndUpdate(
      { _id: notificationId, userId: req.user!._id },
      { readAt: new Date() },
      { returnDocument: "after" },
    );

    if (!notification) throw new NotFoundExceptions("Notification Not Found");

    return res.status(200).json({
      status: "success",
      message: "Notification Marked As Read",
      data: { notification },
    });
  };

  markAllAsRead = async (req: Request, res: Response): Promise<Response> => {
    const result = await notificationModel.updateMany(
      { userId: req.user!._id, readAt: { $exists: false } },
      { readAt: new Date() },
    );

    return res.status(200).json({
      status: "success",
      message: "All Notifications Marked As Read",
      data: { modified: result.modifiedCount },
    });
  };

  deleteNotification = async (req: Request, res: Response): Promise<Response> => {
    const { notificationId }: INotificationParamsDTO = req.params as {
      notificationId: string;
    };

    const notification = await notificationModel.findOneAndDelete({
      _id: notificationId,
      userId: req.user!._id,
    });

    if (!notification) throw new NotFoundExceptions("Notification Not Found");

    return res.status(200).json({
      status: "success",
      message: "Notification Deleted Successfully",
    });
  };

  clearAll = async (req: Request, res: Response): Promise<Response> => {
    const result = await notificationModel.deleteMany({
      userId: req.user!._id,
    });

    return res.status(200).json({
      status: "success",
      message: "All Notifications Cleared",
      data: { deleted: result.deletedCount },
    });
  };
}
export default new NotificationService();
