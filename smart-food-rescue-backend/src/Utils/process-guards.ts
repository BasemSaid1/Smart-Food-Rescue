import { isRedisError, messageOf } from "./redis/redis";

export type ProcessErrorAction = "ignore" | "exit";

// أخطاء Redis بتيجي من مسار اختياري (الإشعارات والشات بين الـ instances)،
// فمينفعش تقتل السيرفر. أي خطأ تاني بيفضل بسلوكه الافتراضي.
export const classifyProcessError = (error: unknown): ProcessErrorAction =>
  isRedisError(error) ? "ignore" : "exit";

// الحراسات دي بتتحط قبل أي حاجة في index.ts
export const installProcessGuards = (): void => {
  process.on("unhandledRejection", (reason) => {
    if (classifyProcessError(reason) === "ignore") {
      console.warn(
        "[redis] unhandled rejection from the redis client ignored:",
        messageOf(reason),
      );
      return;
    }

    console.error("[process] unhandled rejection", reason);
  });

  process.on("uncaughtException", (error) => {
    if (classifyProcessError(error) === "ignore") {
      console.warn(
        "[redis] uncaught exception from the redis client ignored, server stays up:",
        messageOf(error),
      );
      return;
    }

    console.error("[process] uncaught exception", error);
    process.exit(1);
  });
};
