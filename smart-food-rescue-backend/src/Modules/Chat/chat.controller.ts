import { validation } from "../../Middlewares/validation.middleware";
import { Router } from "express";
import { authentication } from "../../Middlewares/authentication.middleware";
import chatService from "./chat.service";
import * as validators from "./chat.validation";

const router = Router();
router.use(authentication());

// لازم قبل /:requestId عشان مايتقرأش كمعرّف طلب
router.get("/unread", chatService.unreadSummary);

// رسايل الشات على الطلب نفسه
router.get(
  "/:requestId",
  validation(validators.listChatSchema),
  chatService.listMessages,
);

router.post(
  "/:requestId",
  validation(validators.sendMessageSchema),
  chatService.sendMessage,
);

router.patch(
  "/:requestId/read",
  validation(validators.markReadSchema),
  chatService.markRead,
);

export default router;
