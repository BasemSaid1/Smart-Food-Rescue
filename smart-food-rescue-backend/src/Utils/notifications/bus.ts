import { EventEmitter } from "node:events";

// ناقل داخلي للإشعارات: الإشعار بيتحفظ في الداتابيز، وبعدها بيتنشر هنا
// عشان الـ SSE يوصّله للمتصفح في نفس اللحظة بدل ما الفرونت يسأل كل شوية
export interface INotificationEvent {
  userId: string;
  notification: Record<string, unknown>;
}

export const NOTIFICATION_CHANNEL = "notification";

export const notificationBus = new EventEmitter();

// كل تاب مفتوح بيمسك listener، فبنرفع الحد
notificationBus.setMaxListeners(200);
