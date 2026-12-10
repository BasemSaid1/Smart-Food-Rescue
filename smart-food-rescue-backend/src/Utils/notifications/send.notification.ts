import mongoose, { Types } from "mongoose";
import {
  notificationModel,
  NotificationTypeEnum,
} from "../../DB/Models/notification.model";
import { publishNotification } from "./bus";

// نفس الإشعار بالظبط (نفس المستخدم والنوع والنص والطلب) اللي اتبعت في
// آخر دقيقة بيتجاهل. الحدث الواحد ممكن يتنفذ مرتين (إعادة محاولة، أو
// السوكيت والـ REST مع بعض)، وكان بيوصل للمستخدم إشعارين متطابقين.
// الإشعارات المتشابهة بعد الدقيقة بتعدي عادي (تغيير موعد مثلًا).
export const NOTIFICATION_DEDUPE_WINDOW_MS = 60 * 1000;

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
    const duplicate = await notificationModel.exists({
      userId: data.userId,
      senderId: data.senderId,
      type: data.type,
      title: data.title,
      body: data.body,
      ...(data.requestId && { requestId: data.requestId }),
      createdAt: { $gte: new Date(Date.now() - NOTIFICATION_DEDUPE_WINDOW_MS) },
    });

    if (duplicate) return;

    const notification = await notificationModel.create({
      userId: data.userId,
      senderId: data.senderId,
      type: data.type,
      title: data.title,
      body: data.body,
      ...(data.donationId && { donationId: data.donationId }),
      ...(data.requestId && { requestId: data.requestId }),
    });

    // بعد ما اتحفظ: نبلّغ أي تاب مفتوح للعضو ده فورًا (SSE)
    // محليًا، أو على Redis لو موجود عشان يوصل لتاب مفتوح على instance تانية
    await publishNotification({
      userId: data.userId.toString(),
      notification: notification.toObject() as unknown as Record<string, unknown>,
    });
  } catch (error) {
    // لو الاتصال اتقفل (نهاية الاختبارات مثلًا) مش بنلوّث اللوج
    if (mongoose.connection.readyState === 1) {
      console.error("fail to save notification", error);
    }
  }
};
