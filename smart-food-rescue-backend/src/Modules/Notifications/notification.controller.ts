import { validation } from "../../Middlewares/validation.middleware";
import * as validators from "./notification.validation";
import { Router } from "express";
import { authentication } from "../../Middlewares/authentication.middleware";
import notificationService from "./notification.service";

const router = Router();
router.use(authentication());

router.get(
  "/",
  validation(validators.listNotificationSchema),
  notificationService.listAllNotification,
);

router.get("/unread", notificationService.unreadCount);

// بث مباشر (Server-Sent Events) للتاب المفتوح
router.get("/stream", notificationService.stream);

router.patch(
  "/mark-as-read/:notificationId",
  validation(validators.notificationParamsSchema),
  notificationService.markAsRead,
);

router.patch("/mark-all-as-read", notificationService.markAllAsRead);

router.delete(
  "/delete/:notificationId",
  validation(validators.notificationParamsSchema),
  notificationService.deleteNotification,
);

router.delete("/clear-all-notification", notificationService.clearAll);

export default router;
