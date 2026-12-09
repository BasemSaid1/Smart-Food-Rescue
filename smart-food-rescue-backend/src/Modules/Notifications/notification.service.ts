import { Request, Response } from "express";
import { parsePagination } from "../../Utils/pagination";
import { INotificationParamsDTO } from "./notification.dto";
import { NotFoundExceptions } from "../../Utils/response/error.response";
import { notificationModel } from "../../DB/Models/notification.model";

class NotificationService {
  constructor() {}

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
