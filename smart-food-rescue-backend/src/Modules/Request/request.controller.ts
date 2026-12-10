import { validation } from "../../Middlewares/validation.middleware";
import requestService from "./request.service";
import * as validators from "../Request/request.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import { RoleEnum } from "../../Utils/enums/user.enum";

const router = Router();
router.use(authentication());

router.post(
  "/",
  authorization(RoleEnum.Charity),
  validation(validators.createRequestSchema),
  requestService.createRequest,
);

router.get(
  "/my",
  authorization(RoleEnum.Charity),
  validation(validators.listRequestSchema),
  requestService.listMyRequests,
);

router.get(
  "/incoming",
  authorization(RoleEnum.Donor),
  validation(validators.listRequestSchema),
  requestService.listIncomingRequests,
);

router.get(
  "/:requestId",
  validation(validators.requestIdParamsSchema),
  requestService.getRequestById,
);

router.patch(
  "/:requestId/accept",
  authorization(RoleEnum.Donor),
  validation(validators.requestIdParamsSchema),
  requestService.acceptRequest,
);

router.patch(
  "/:requestId/reject",
  authorization(RoleEnum.Donor),
  validation(validators.rejectRequestSchema),
  requestService.rejectRequest,
);

router.patch(
  "/:requestId/pickup",
  authorization(RoleEnum.Charity),
  validation(validators.pickupRequestSchema),
  requestService.pickupRequest,
);

router.patch(
  "/:requestId/rate",
  authorization(RoleEnum.Donor),
  validation(validators.rateRequestSchema),
  requestService.rateRequest,
);

router.patch(
  "/:requestId/deliver",
  authorization(RoleEnum.Charity),
  validation(validators.requestIdParamsSchema),
  requestService.deliverRequest,
);

router.patch(
  "/:requestId/cancel",
  validation(validators.requestIdParamsSchema),
  requestService.cancelRequest,
);

export default router;
