import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NOTIFICATION_CHANNEL,
  notificationBus,
  publishNotification,
} from "../Utils/notifications/bus";
import { isRedisConfigured } from "../Utils/redis/redis";
import { env } from "../Config/config.service";

test("without REDIS_URL notifications are delivered in memory", async () => {
  (env as { REDIS_URL?: string | undefined }).REDIS_URL = undefined;

  assert.equal(isRedisConfigured(), false);

  const seen: unknown[] = [];
  const listener = (event: unknown): void => {
    seen.push(event);
  };

  notificationBus.on(NOTIFICATION_CHANNEL, listener);
  await publishNotification({
    userId: "user-1",
    notification: { title: "New Food Request" },
  });
  notificationBus.off(NOTIFICATION_CHANNEL, listener);

  assert.deepEqual(seen, [
    { userId: "user-1", notification: { title: "New Food Request" } },
  ]);
});

test("the bus keeps the event shape the SSE stream expects", async () => {
  (env as { REDIS_URL?: string | undefined }).REDIS_URL = undefined;

  const received = await new Promise<{ userId: string }>((resolve) => {
    notificationBus.once(NOTIFICATION_CHANNEL, (event: { userId: string }) =>
      resolve(event),
    );
    void publishNotification({
      userId: "user-2",
      notification: { _id: "n1" },
    });
  });

  assert.equal(received.userId, "user-2");
});
