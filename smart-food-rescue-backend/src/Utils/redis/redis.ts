import { env } from "../../Config/config.service";

// redis اختياري بالكامل: لو REDIS_URL موجود في Config/dev.env بنستخدمه
// في نشر الإشعارات بين الـ instances وفي socket.io adapter.
// لو مش موجود، أو وقع في أي وقت، المشروع بيكمل على الذاكرة في instance واحدة.
export interface IRedisClient {
  connect(): Promise<unknown>;
  duplicate(): IRedisClient;
  publish(channel: string, payload: string): Promise<number>;
  // مهم: في node-redis v4 الاشتراك لازم ياخد listener دالة.
  // subscribe(channel) من غير listener بيوقع العملية أول رسالة
  // (listener is not a function) لأن الكلاينت بينادي undefined.
  subscribe(
    channel: string,
    listener: (payload: string, channel: string) => void,
  ): Promise<unknown>;
  on(event: string, handler: (...args: any[]) => void): unknown;
  quit(): Promise<unknown>;
  disconnect?(): void;
}

interface IRedisModule {
  createClient: (options: { url: string }) => IRedisClient;
}

export type RedisClients = { pub: IRedisClient; sub: IRedisClient };

export const isRedisConfigured = (): boolean => Boolean(env.REDIS_URL);

// عنوان Redis من غير اسم مستخدم أو باسورد، عشان اللوج مايسرّبش أسرار
export const redisTarget = (): string => {
  const url = env.REDIS_URL ?? "";

  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || "6379"}`;
  } catch {
    return "the configured redis url";
  }
};

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// تحذير مرة واحدة لكل نوع مشكلة: لو Redis واقع، الكلاينت بيرمي أخطاء
// كل شوية ومش عايزين اللوج يتغرق
const warned = new Set<string>();

export const warnOnce = (key: string, message: string, error?: unknown): void => {
  if (warned.has(key)) return;
  warned.add(key);
  if (error === undefined) console.warn(message);
  else console.warn(message, messageOf(error));
};

export const resetWarnings = (): void => warned.clear();

// أخطاء جاية من عميل Redis (اتصال، قناة، listener) مش من كود المشروع.
// بنستخدمها في الحراسات على مستوى العملية عشان السيرفر مايقعش
// بسبب مسار اختياري.
export const isRedisError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;

  const typed = error as {
    name?: string;
    code?: string;
    message?: string;
    stack?: string;
  };

  // بنبص على اسم الخطأ وكوده ورسالته، ومش بنبص على الـ stack كله
  // عشان أي ملف في المشروع اسمه فيه redis مايتحسبش خطأ Redis
  const text = [typed.name ?? "", typed.code ?? "", typed.message ?? ""]
    .join(" ")
    .toLowerCase();

  if (text.includes("pubsub") || text.includes("pub/sub")) return true;
  if (/\bredis\b/.test(text)) return true;

  // أو الخطأ طالع من جوه مكتبة Redis نفسها
  return /node_modules[\\/](@redis[\\/]|redis[\\/]|@socket\.io[\\/]redis-adapter)/i.test(
    typed.stack ?? "",
  );
};

// تحميل وقت التشغيل: لو الحزمة مش متسطبة المشروع مايقعش،
// بنطبع تحذير ونكمل بالذاكرة.
export const loadOptionalModule = <T>(name: string): T | null => {
  try {
    return require(name) as T;
  } catch {
    return null;
  }
};

let clients: RedisClients | null = null;
let pending: Promise<RedisClients | null> | null = null;
let nextAttemptAt = 0;

// لو الاتصال فشل، بنستنى شوية قبل المحاولة الجديدة بدل ما كل إشعار
// يحاول يتصل من الأول
const RETRY_AFTER_MS = 30_000;

// عميل node-redis بيفضل يحاول يتصل من غير ما يقف، فلو Redis مش شغال
// الـ connect() مش هيرجع أبدًا. عشان كده بنحط سقف للاتصال الأول:
// لو عدّى، بنقفل العملاء ونكمل في الذاكرة.
const CONNECT_TIMEOUT_MS = 5_000;

const withTimeout = async <T>(
  work: Promise<T>,
  ms: number,
): Promise<T | "timeout"> => {
  let timer: NodeJS.Timeout | undefined;

  const guard = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), ms);
  });

  try {
    return await Promise.race([work, guard]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const dispose = async (clientsToClose: IRedisClient[]): Promise<void> => {
  for (const client of clientsToClose) {
    try {
      client.disconnect?.();
    } catch {
      // العميل ممكن يكون مقفول أصلاً
    }
  }

  await withTimeout(
    Promise.allSettled(clientsToClose.map((client) => client.quit())),
    2_000,
  );
};

const connect = async (): Promise<RedisClients | null> => {
  const module = loadOptionalModule<IRedisModule>("redis");

  if (!module?.createClient) {
    warnOnce(
      "missing",
      "[redis] REDIS_URL is set but the redis package is not installed, staying in memory",
    );
    return null;
  }

  const pub = module.createClient({ url: env.REDIS_URL as string });
  const sub = pub.duplicate();

  // كل كلاينت لازم يكون عليه listener للأخطاء، وإلا الخطأ يبقى unhandled
  pub.on("error", (error: unknown) =>
    warnOnce("pub-error", "[redis] publisher error, notifications stay in memory:", error),
  );
  sub.on("error", (error: unknown) =>
    warnOnce("sub-error", "[redis] subscriber error, notifications stay in memory:", error),
  );
  sub.on("reconnecting", () =>
    warnOnce("reconnecting", "[redis] connection lost, reconnecting..."),
  );

  try {
    const connected = await withTimeout(
      Promise.all([pub.connect(), sub.connect()]),
      CONNECT_TIMEOUT_MS,
    );

    if (connected === "timeout") {
      warnOnce(
        "connect-timeout",
        `[redis] no answer from ${redisTarget()} in ${CONNECT_TIMEOUT_MS / 1000}s, staying in memory`,
      );
      await dispose([pub, sub]);
      return null;
    }
  } catch (error) {
    warnOnce("connect", "[redis] could not connect, staying in memory:", error);
    await dispose([pub, sub]);
    return null;
  }

  clients = { pub, sub };
  return clients;
};

// عميلين: واحد للنشر وواحد للاشتراك (اللي بيشترك مايقدرش ينشر)
export const getRedisClients = async (): Promise<RedisClients | null> => {
  if (!isRedisConfigured()) return null;
  if (clients) return clients;
  if (pending) return pending;
  if (Date.now() < nextAttemptAt) return null;

  pending = connect()
    .catch((error: unknown) => {
      warnOnce("connect-failed", "[redis] connection failed, staying in memory:", error);
      nextAttemptAt = Date.now() + RETRY_AFTER_MS;
      return null;
    })
    .finally(() => {
      pending = null;
    });

  return pending;
};

// للتستات: بنركب عملاء وهميين بدل Redis حقيقي
export const setRedisClients = (next: RedisClients | null): void => {
  clients = next;
  pending = null;
  nextAttemptAt = 0;
};

export const closeRedis = async (): Promise<void> => {
  if (!clients) return;

  const current = clients;
  clients = null;
  pending = null;

  await dispose([current.pub, current.sub]);
};
