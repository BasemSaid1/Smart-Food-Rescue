import express, { Express, Request, Response } from "express";
import { createServer } from "node:http";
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
  chatController,
  donationController,
  impactController,
  needController,
  notificationController,
  requestController,
  userController,
} from "./Modules";
import docsRouter from "./docs";
import connectDB from "./DB/connection";
import { expireOldDonations } from "./Modules/Donation/donation.service";
import { reconcileDonationStates } from "./Utils/reconcile";
import { removeOrphanUploads } from "./Utils/multer/image-signature";
import { DonationModel } from "./DB/Models/donation.model";
import { csrfProtection } from "./Middlewares/csrf.middleware";
import { createSocketServer } from "./socket";
import { startNotificationBridge } from "./Utils/notifications/bus";
import { language } from "./Middlewares/language.middleware";
import { localizeResponse } from "./Middlewares/localize.middleware";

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

  // ورا proxy (Railway مثلا) لازم السيرفر يثق فيه، وإلا الـ rate limit بيشوف IP الـ proxy
  if (env.TRUST_PROXY > 0) app.set("trust proxy", env.TRUST_PROXY);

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
  // لغة الواجهة الحالية: كل رسالة راجعة بتتبعت بالعربي أو الإنجليزي حسب الطلب
  app.use(language, localizeResponse);
  // الصور بس: مفيش directory listing، ومفيش تخمين لنوع المحتوى، والملف مايتنفذش كصفحة
  app.use(
    "/uploads",
    express.static(resolve("./uploads"), {
      index: false,
      dotfiles: "deny",
      setHeaders: (res, filePath) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
        if (!/\.(png|jpe?g|webp)$/i.test(filePath))
          res.setHeader("Content-Disposition", "attachment");
      },
    }),
  );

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
  app.use("/api/v1/impact", impactController);
  app.use("/api/v1/needs", needController);
  // شات المتبرع والجمعية على الطلب نفسه
  app.use("/api/v1/chats", chatController);

  // واجهة Swagger + ملف الـ OpenAPI (خارج /api/v1 ومش محتاجة تسجيل دخول)
  app.use(docsRouter);

  app.use((req: Request, res: Response) => {
    throw new NotFoundExceptions("Route Not Found");
  });

  app.use(globalErrorHandler);

  // صيانة كل 5 دقايق: قفل التبرعات المنتهية، وتصليح أي تعارض بين حالة الطلب
  // والتبرع (لو عملية اتقطعت في النص)
  const runMaintenance = (): void => {
    expireOldDonations().catch((error: unknown) => {
      console.error("expireOldDonations failed", error);
    });

    removeOrphanUploads("donations", async (path) =>
      Boolean(await DonationModel.exists({ images: path })),
    ).catch((error: unknown) => {
      console.error("removeOrphanUploads failed", error);
    });

    reconcileDonationStates()
      .then((result) => {
        if (
          result.completedDonations ||
          result.releasedDonations ||
          result.reopenedDonations
        )
          console.warn("reconcile fixed inconsistent donations", result);
      })
      .catch((error: unknown) => {
        console.error("reconcileDonationStates failed", error);
      });
  };
  runMaintenance();
  setInterval(runMaintenance, 5 * 60 * 1000).unref();

  // socket.io بيركب على نفس السيرفر ونفس البورت (مسار /socket.io)
  const server = createServer(app);
  await createSocketServer(server);

  // لو REDIS_URL موجود: الإشعارات بتتنقل بين الـ instances.
  // من غيره الإشعارات محلية على نفس الـ instance.
  await startNotificationBridge();

  server.listen(env.PORT, () => {
    console.log(`Server is running on http://127.0.0.1:${env.PORT}`);
  });
};
