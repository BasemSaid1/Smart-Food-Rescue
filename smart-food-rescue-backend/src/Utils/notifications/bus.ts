import { EventEmitter } from "node:events";
import {
  getRedisClients,
  isRedisConfigured,
  messageOf,
  warnOnce,
} from "../redis/redis";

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

  try {
    const clients = await getRedisClients();

    if (!clients) {
      // Redis مش متاح دلوقتي: بنكمل محليًا بدل ما نضيّع الإشعار
      notificationBus.emit(NOTIFICATION_CHANNEL, event);
      return;
    }

    await clients.pub.publish(
      REDIS_NOTIFICATION_CHANNEL,
      JSON.stringify(event),
    );

    if (!bridgeActive) notificationBus.emit(NOTIFICATION_CHANNEL, event);
  } catch (error) {
    // أي فشل في النشر (انقطاع، قناة مقفولة) مينفعش يضيّع الإشعار
    warnOnce("publish", "[redis] publish failed, delivering locally:", error);
    notificationBus.emit(NOTIFICATION_CHANNEL, event);
  }
};

let bridgeStarted = false;
let bridgeActive = false;
let retryTimer: NodeJS.Timeout | null = null;

// محاولة تانية بعد شوية: لو Redis قام بعد ما السيرفر بدأ
const retryBridgeLater = (): void => {
  if (retryTimer || !isRedisConfigured()) return;

  retryTimer = setTimeout(() => {
    retryTimer = null;
    void startNotificationBridge();
  }, 30_000);

  // المؤقت ده مش لازم يعطّل إغلاق العملية
  retryTimer.unref?.();
};

// للتستات: بنسمح بإعادة التشغيل من غير ما نكرر الاشتراك
export const resetNotificationBridge = (): void => {
  bridgeStarted = false;
  bridgeActive = false;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

// لو الاشتراك مش شغال، الرسالة اللي بنشرها على Redis مش هترجع لنا،
// فبنوصّلها محليًا بنفسنا عشان تابات الـ instance دي ماتضيعش إشعارها
export const isNotificationBridgeActive = (): boolean => bridgeActive;

// الـ subscriber بيفرّغ رسايل Redis على الـ EventEmitter المحلي،
// فأي تاب مفتوح على أي instance بيوصله إشعاره.
// مهم: listener لازم يكون دالة، وبنستدعيه مرة واحدة بس.
export const startNotificationBridge = async (): Promise<void> => {
  if (!isRedisConfigured() || bridgeStarted) return;

  bridgeStarted = true;

  try {
    const clients = await getRedisClients();

    if (!clients) {
      // مش متاح دلوقتي: بنحاول تاني بعد شوية بدل ما نستسلم
      bridgeStarted = false;
      retryBridgeLater();
      return;
    }

    await clients.sub.subscribe(
      REDIS_NOTIFICATION_CHANNEL,
      (payload: string) => {
        try {
          notificationBus.emit(
            NOTIFICATION_CHANNEL,
            JSON.parse(payload) as INotificationEvent,
          );
        } catch (error) {
          console.error("[redis] could not read a notification", messageOf(error));
        }
      },
    );

    bridgeActive = true;
  } catch (error) {
    bridgeStarted = false;
    bridgeActive = false;
    warnOnce(
      "bridge",
      "[redis] notification bridge failed, notifications stay local:",
      error,
    );
  }
};
