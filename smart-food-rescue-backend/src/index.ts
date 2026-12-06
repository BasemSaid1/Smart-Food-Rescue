import { bootstrap } from "./app.controller";

bootstrap().catch((error: unknown) => {
  console.log("Failed to start app:", error);
  process.exit(1);
});
