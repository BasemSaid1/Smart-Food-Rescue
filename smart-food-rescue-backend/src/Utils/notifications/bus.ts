import { EventEmitter } from "node:events";
import { getRedisClients, isRedisConfigured } from "../redis/redis";

// ناقل داخلي للإشعارات: الإشعار بيتحفظ في الداتابيز، وبعدها بيتنشر هنا
// عشان الـ SSE يوصّله للمتصفح في نفس اللحظة بدل ما الفرونت يسأل كل شوية
export interface INotificationEvent {
  userId: string;
  notification: Record<string, unknown>;
}

export const NOTIFICATION_CHANNEL = "notification";

// قناة Redis اللي الإشعار بيتنقل عليها بين الـ instances
export const REDIS_NOTIFICATION_CHANNEL = "sfr:notifications";

export const notificationBus = new EventEmitter();

// كل تاب مفتوح بيمسك listener، فبنرفع الحد
notificationBus.setMaxListeners(200);

// بننشر الإشعار محليًا، أو على Redis لو موجود. لما Redis يبقى موجود
// كل instance (ومنها اللي نشرت) بتستلم الرسالة من الـ subscriber تحت،
// فالحدث بيتوزع مرة واحدة على كل الـ instances.
export const publishNotification = async (
  event: INotificationEvent,
): Promise<void> => {
  if (!isRedisConfigured()) {
    notificationBus.emit(NOTIFICATION_CHANNEL, event);
    return;
  }

  const clients = await getRedisClients();

  if (!clients) {
    // Redis مش متاح دلوقتي: بنكمل محليًا بدل ما نضيّع الإشعار
    notificationBus.emit(NOTIFICATION_CHANNEL, event);
    return;
  }

  try {
    await clients.pub.publish(
      REDIS_NOTIFICATION_CHANNEL,
      JSON.stringify(event),
    );
  } catch (error) {
    console.error("[redis] publish failed, delivering locally", error);
    notificationBus.emit(NOTIFICATION_CHANNEL, event);
  }
};

// الـ subscriber بيفرّغ رسايل Redis على الـ EventEmitter المحلي،
// فأي تاب مفتوح على أي instance بيوصله إشعاره
export const startNotificationBridge = async (): Promise<void> => {
  if (!isRedisConfigured()) return;

  const clients = await getRedisClients();
  if (!clients) return;

  await clients.sub.subscribe(REDIS_NOTIFICATION_CHANNEL);

  clients.sub.on("message", (channel: string, payload: string) => {
    if (channel !== REDIS_NOTIFICATION_CHANNEL) return;

    try {
      notificationBus.emit(
        NOTIFICATION_CHANNEL,
        JSON.parse(payload) as INotificationEvent,
      );
    } catch (error) {
      console.error("[redis] could not read a notification", error);
    }
  });
};
