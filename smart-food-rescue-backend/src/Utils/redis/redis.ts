import { env } from "../../Config/config.service";

// redis اختياري بالكامل: لو REDIS_URL موجود في Config/dev.env بنستخدمه
// في نشر الإشعارات بين الـ instances وفي socket.io adapter.
// لو مش موجود المشروع بيشتغل عادي على instance واحدة بـ EventEmitter.
export interface IRedisClient {
  connect(): Promise<unknown>;
  duplicate(): IRedisClient;
  publish(channel: string, payload: string): Promise<number>;
  subscribe(channel: string): Promise<unknown>;
  on(event: string, handler: (...args: any[]) => void): unknown;
  quit(): Promise<unknown>;
}

interface IRedisModule {
  createClient: (options: { url: string }) => IRedisClient;
}

export type RedisClients = { pub: IRedisClient; sub: IRedisClient };

export const isRedisConfigured = (): boolean => Boolean(env.REDIS_URL);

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

const connect = async (): Promise<RedisClients | null> => {
  const module = loadOptionalModule<IRedisModule>("redis");

  if (!module?.createClient) {
    console.warn(
      "[redis] REDIS_URL is set but the redis package is not installed, staying in memory",
    );
    return null;
  }

  const pub = module.createClient({ url: env.REDIS_URL as string });
  const sub = pub.duplicate();

  pub.on("error", (error: unknown) => console.error("[redis] publisher", error));
  sub.on("error", (error: unknown) =>
    console.error("[redis] subscriber", error),
  );

  await Promise.all([pub.connect(), sub.connect()]);

  clients = { pub, sub };
  return clients;
};

// عميلين: واحد للنشر وواحد للاشتراك (اللي بيشترك مايقدرش ينشر)
export const getRedisClients = async (): Promise<RedisClients | null> => {
  if (!isRedisConfigured()) return null;
  if (clients) return clients;

  if (!pending) {
    pending = connect().catch((error: unknown) => {
      console.warn("[redis] connection failed, staying in memory:", error);
      return null;
    });
  }

  return pending;
};

export const closeRedis = async (): Promise<void> => {
  if (!clients) return;
  const current = clients;
  clients = null;
  pending = null;
  await Promise.allSettled([current.pub.quit(), current.sub.quit()]);
};
