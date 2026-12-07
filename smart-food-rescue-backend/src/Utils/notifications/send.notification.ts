import mongoose, { Types } from "mongoose";
import {
  notificationModel,
  NotificationTypeEnum,
} from "../../DB/Models/notification.model";

export const sendNotification = async (data: {
  userId: Types.ObjectId;
  senderId: Types.ObjectId;
  type: NotificationTypeEnum;
  title: string;
  body: string;
  donationId?: Types.ObjectId;
  requestId?: Types.ObjectId;
}): Promise<void> => {
  try {
    await notificationModel.create({
      userId: data.userId,
      senderId: data.senderId,
      type: data.type,
      title: data.title,
      body: data.body,
      ...(data.donationId && { donationId: data.donationId }),
      ...(data.requestId && { requestId: data.requestId }),
    });
  } catch (error) {
    // لو الاتصال اتقفل (نهاية الاختبارات مثلًا) مش بنلوّث اللوج
    if (mongoose.connection.readyState === 1) {
      console.error("fail to save notification", error);
    }
  }
};
