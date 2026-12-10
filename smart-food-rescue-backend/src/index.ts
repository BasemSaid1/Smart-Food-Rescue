import { bootstrap } from "./app.controller";
import { assertEnv } from "./Config/config.service";
import { installProcessGuards } from "./Utils/process-guards";

// حراسات العملية الأول: أي خطأ جاي من عميل Redis (مسار اختياري)
// بيتسجل والسيرفر بيكمل، بدل ما العملية كلها تقع
installProcessGuards();

// بنتحقق من الإعدادات قبل أي حاجة تانية
try {
  assertEnv();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

bootstrap().catch((error: unknown) => {
  console.log("Failed to start app:", error);
  process.exit(1);
});
