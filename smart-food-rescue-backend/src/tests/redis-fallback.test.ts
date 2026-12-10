import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  IRedisClient,
  RedisClients,
  closeRedis,
  getRedisClients,
  isRedisConfigured,
  isRedisError,
  resetWarnings,
  setRedisClients,
} from "../Utils/redis/redis";
import {
  NOTIFICATION_CHANNEL,
  REDIS_NOTIFICATION_CHANNEL,
  notificationBus,
  publishNotification,
  resetNotificationBridge,
  startNotificationBridge,
} from "../Utils/notifications/bus";
import {
  classifyProcessError,
  installProcessGuards,
} from "../Utils/process-guards";
import { env } from "../Config/config.service";

interface IRecording {
  subscribes: Array<{ channel: string; listener: unknown }>;
  published: Array<{ channel: string; payload: string }>;
}

const fakeClient = (
  state: IRecording,
  role: "pub" | "sub",
  options: { failPublish?: boolean; failSubscribe?: boolean } = {},
): IRedisClient =>
  ({
    connect: async () => undefined,
    duplicate: () => undefined as unknown as IRedisClient,
    quit: async () => undefined,
    on: () => undefined,
    publish: async (channel: string, payload: string) => {
      if (options.failPublish) throw new Error("redis connection is closed");
      state.published.push({ channel, payload });
      return 1;
    },
    subscribe: async (
      channel: string,
      listener: (payload: string, channel: string) => void,
    ) => {
      if (options.failSubscribe) throw new Error("subscribe failed");
      if (role === "sub") state.subscribes.push({ channel, listener });
      return undefined;
    },
  }) as unknown as IRedisClient;

const fakeClients = (
  options: { failPublish?: boolean; failSubscribe?: boolean } = {},
): { clients: RedisClients; state: IRecording } => {
  const state: IRecording = { subscribes: [], published: [] };

  return {
    clients: {
      pub: fakeClient(state, "pub", options),
      sub: fakeClient(state, "sub", options),
    },
    state,
  };
};

const useRedis = (): void => {
  (env as { REDIS_URL?: string | undefined }).REDIS_URL =
    "redis://127.0.0.1:6379";
};

beforeEach(() => {
  resetWarnings();
  resetNotificationBridge();
  setRedisClients(null);
  useRedis();
});

afterEach(async () => {
  // setRedisClients(null) بيسيب المرجع بس من غير ما يقفل العملاء، فلو فيه
  // اتصال حقيقي اتفتح بيفضل مفتوح والعملية ماتخرجش
  await closeRedis();
  setRedisClients(null);
  resetNotificationBridge();
  resetWarnings();
  (env as { REDIS_URL?: string | undefined }).REDIS_URL = undefined;
});

test("the bridge subscribes with a real function listener, exactly once", async () => {
  const { clients, state } = fakeClients();
  setRedisClients(clients);

  await startNotificationBridge();
  await startNotificationBridge();

  assert.equal(state.subscribes.length, 1);
  assert.equal(state.subscribes[0]?.channel, REDIS_NOTIFICATION_CHANNEL);
  assert.equal(typeof state.subscribes[0]?.listener, "function");
});

test("a message on the redis channel reaches the local bus", async () => {
  const { clients, state } = fakeClients();
  setRedisClients(clients);

  const seen: unknown[] = [];
  const listener = (event: unknown): void => {
    seen.push(event);
  };

  notificationBus.on(NOTIFICATION_CHANNEL, listener);

  await startNotificationBridge();

  const bridge = state.subscribes[0]?.listener as (
    payload: string,
    channel: string,
  ) => void;

  bridge(
    JSON.stringify({ userId: "u1", notification: { _id: "n1" } }),
    REDIS_NOTIFICATION_CHANNEL,
  );

  notificationBus.off(NOTIFICATION_CHANNEL, listener);

  assert.deepEqual(seen, [{ userId: "u1", notification: { _id: "n1" } }]);
});

test("a broken subscribe does not throw and notifications stay local", async () => {
  const { clients, state } = fakeClients({ failSubscribe: true });
  setRedisClients(clients);

  await assert.doesNotReject(() => startNotificationBridge());
  assert.equal(state.subscribes.length, 0);

  const seen: unknown[] = [];
  const listener = (event: unknown): void => {
    seen.push(event);
  };

  notificationBus.on(NOTIFICATION_CHANNEL, listener);
  await publishNotification({ userId: "u2", notification: { _id: "n2" } });
  notificationBus.off(NOTIFICATION_CHANNEL, listener);

  assert.equal(seen.length, 1);
});

test("a failed publish falls back to the local bus without rejecting", async () => {
  const { clients } = fakeClients({ failPublish: true });
  setRedisClients(clients);

  const seen: unknown[] = [];
  const listener = (event: unknown): void => {
    seen.push(event);
  };

  notificationBus.on(NOTIFICATION_CHANNEL, listener);
  await assert.doesNotReject(() =>
    publishNotification({ userId: "u3", notification: { _id: "n3" } }),
  );
  notificationBus.off(NOTIFICATION_CHANNEL, listener);

  assert.deepEqual(seen, [{ userId: "u3", notification: { _id: "n3" } }]);
});

test("without REDIS_URL nothing touches redis", async () => {
  (env as { REDIS_URL?: string | undefined }).REDIS_URL = undefined;

  assert.equal(isRedisConfigured(), false);
  assert.equal(await getRedisClients(), null);
  await assert.doesNotReject(() => startNotificationBridge());
});

test(
  "a redis url with nothing behind it fails fast instead of hanging the start",
  { timeout: 15_000 },
  async () => {
    // عميل node-redis بيفضل يحاول للأبد، والسيرفر كان بيقف مستني.
    // المطلوب: نرجع null في وقت معقول ونكمل في الذاكرة.
    (env as { REDIS_URL?: string | undefined }).REDIS_URL =
      "redis://127.0.0.1:6399";

    const startedAt = Date.now();
    const clients = await getRedisClients();
    const elapsed = Date.now() - startedAt;

    assert.equal(clients, null);
    assert.ok(elapsed < 10_000, `took ${elapsed}ms`);
  },
);

test("a redis listener crash is classified as an ignorable error", () => {
  // نفس الخطأ اللي وقع عند باسم: listener مش دالة جوه @redis/client
  const crash = new TypeError("listener is not a function");
  crash.stack = [
    "TypeError: listener is not a function",
    "    at PubSub._PubSub_emitPubSubMessage (node_modules/@redis/client/dist/lib/client/pub-sub.js:304:9)",
    "    at PubSub.handleMessageReply (node_modules/@redis/client/dist/lib/client/pub-sub.js:212:24)",
  ].join("\n");

  assert.equal(isRedisError(crash), true);
  assert.equal(classifyProcessError(crash), "ignore");

  // خطأ من كود المشروع بيفضل بسلوكه الافتراضي
  assert.equal(isRedisError(new Error("Cannot read properties of null")), false);
  assert.equal(classifyProcessError(new Error("Cannot read properties of null")), "exit");
});

test("installing the process guards twice does not throw", () => {
  assert.doesNotThrow(() => installProcessGuards());
  assert.doesNotThrow(() => installProcessGuards());
});
