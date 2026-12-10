import { validation } from "../../Middlewares/validation.middleware";
import adminService from "./admin.service";
import * as validators from "../Admin/admin.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import { RoleEnum } from "../../Utils/enums/user.enum";

const router = Router();
router.use(authentication(), authorization(RoleEnum.Admin));

router.get("/stats", adminService.getStats);

router.get(
  "/users",
  validation(validators.listUsersSchema),
  adminService.listUsers,
);

router.patch(
  "/users/:userId/block",
  validation(validators.userIdParamsSchema),
  adminService.blockUser,
);

router.patch(
  "/users/:userId/unblock",
  validation(validators.userIdParamsSchema),
  adminService.unblockUser,
);

router.patch(
  "/users/:userId/verification",
  validation(validators.verifyCharitySchema),
  adminService.verifyCharity,
);

router.post(
  "/users/:userId/reset-password",
  validation(validators.userIdParamsSchema),
  adminService.issuePasswordReset,
);

router.get(
  "/donations",
  validation(validators.listAdminDonationsSchema),
  adminService.listDonations,
);

router.get(
  "/audit",
  validation(validators.listAuditLogsSchema),
  adminService.listAuditLogs,
);

router.get(
  "/requests",
  validation(validators.listAdminRequestsSchema),
  adminService.listRequests,
);

export default router;
