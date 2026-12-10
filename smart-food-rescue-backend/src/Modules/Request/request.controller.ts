import { validation } from "../../Middlewares/validation.middleware";
import requestService from "./request.service";
import * as validators from "../Request/request.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import { RoleEnum } from "../../Utils/enums/user.enum";
import {
  localFileUpload,
  uploadErrorHandler,
  uploadLimits,
} from "../../Utils/multer/local.multer";
import {
  cleanupUploadsOnFailure,
  verifyUploadedImages,
} from "../../Utils/multer/image-signature";

const router = Router();
router.use(authentication());

// نفس سلسلة رفع الصور المستخدمة في التبرعات، بس لمجلد إثبات الاستلام
const proofUpload = [
  cleanupUploadsOnFailure,
  localFileUpload({
    validation: uploadLimits.deliveryProof.mimetypes,
    maxSizeMB: uploadLimits.deliveryProof.maxSizeMB,
    maxFiles: uploadLimits.deliveryProof.maxFiles,
    folder: "proofs",
  }).array("photos", uploadLimits.deliveryProof.maxFiles),
  uploadErrorHandler,
  verifyUploadedImages,
];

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

// الجمعية بتقترح موعد الاستلام والمتبرع بيأكده
router.patch(
  "/:requestId/schedule",
  authorization(RoleEnum.Charity),
  validation(validators.schedulePickupSchema),
  requestService.schedulePickup,
);

router.patch(
  "/:requestId/schedule/confirm",
  authorization(RoleEnum.Donor),
  validation(validators.confirmPickupSchema),
  requestService.confirmPickup,
);

router.patch(
  "/:requestId/pickup",
  authorization(RoleEnum.Charity),
  validation(validators.pickupRequestSchema),
  requestService.pickupRequest,
);

// إثبات الاستلام بالصور قبل التسليم
router.post(
  "/:requestId/proof",
  authorization(RoleEnum.Charity),
  ...proofUpload,
  validation(validators.proofSchema),
  requestService.attachProof,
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
  ...proofUpload,
  validation(validators.deliverRequestSchema),
  requestService.deliverRequest,
);

router.patch(
  "/:requestId/cancel",
  validation(validators.cancelRequestSchema),
  requestService.cancelRequest,
);

export default router;
