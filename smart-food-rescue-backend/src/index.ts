import { bootstrap } from "./app.controller";
import { assertEnv } from "./Config/config.service";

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
