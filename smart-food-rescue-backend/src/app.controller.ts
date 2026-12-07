import express, { Express, Request, Response } from "express";
import helmet from "helmet";
import cors from "cors";
import { resolve } from "node:path";
import { env } from "./Config/config.service";
import { corsOptions } from "./Utils/cors/cors";
import rateLimit, { RateLimitRequestHandler } from "express-rate-limit";
import {
  globalErrorHandler,
  NotFoundExceptions,
} from "./Utils/response/error.response";
import {
  adminController,
  aiController,
  authController,
  donationController,
  notificationController,
  requestController,
  userController,
} from "./Modules";
import connectDB from "./DB/connection";
import { csrfProtection } from "./Middlewares/csrf.middleware";

const limiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  message: {
    status: 429,
    message: "Too Many Requests , Please Try Agin Later",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export const bootstrap = async (): Promise<void> => {
  const app: Express = express();

  // الصور المرفوعة بتتقدم للفرونت على بورت تاني
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(cors(corsOptions), limiter);
  app.use(express.json());
  // حماية CSRF للطلبات اللي بتستخدم كوكيز
  app.use(csrfProtection);
  app.use("/uploads", express.static(resolve("./uploads")));

  await connectDB();

  app.get("/", (req: Request, res: Response) => {
    return res
      .status(200)
      .json({ message: `Welcome To ${env.APPLICATION_NAME} App` });
  });

  app.use("/api/v1/auth", authController);
  app.use("/api/v1/users", userController);
  app.use("/api/v1/donations", donationController);
  app.use("/api/v1/requests", requestController);
  app.use("/api/v1/notifications", notificationController);
  app.use("/api/v1/admin", adminController);
  app.use("/api/v1/ai", aiController);

  app.use((req: Request, res: Response) => {
    throw new NotFoundExceptions("Route Not Found");
  });

  app.use(globalErrorHandler);

  app.listen(env.PORT, () => {
    console.log(`Server is running on http://127.0.0.1:${env.PORT}`);
  });
};
