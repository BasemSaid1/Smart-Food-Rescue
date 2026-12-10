import { validation } from "../../Middlewares/validation.middleware";
import donationService from "./donation.service";
import * as validators from "../Donation/donation.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import {
  localFileUpload,
  uploadErrorHandler,
  uploadLimits,
} from "../../Utils/multer/local.multer";
import {
  cleanupUploadsOnFailure,
  verifyUploadedImages,
} from "../../Utils/multer/image-signature";
import { RoleEnum } from "../../Utils/enums/user.enum";

const router = Router();
router.use(authentication());

router.post(
  "/",
  authorization(RoleEnum.Donor),
  cleanupUploadsOnFailure,
  localFileUpload({
    validation: uploadLimits.donationImages.mimetypes,
    maxSizeMB: uploadLimits.donationImages.maxSizeMB,
    maxFiles: uploadLimits.donationImages.maxFiles,
    folder: "donations",
  }).array("images", uploadLimits.donationImages.maxFiles),
  uploadErrorHandler,
  verifyUploadedImages,
  validation(validators.createDonationSchema),
  donationService.createDonation,
);

router.get("/my", authorization(RoleEnum.Donor), donationService.myDonations);

router.get(
  "/",
  validation(validators.listDonationsSchema),
  donationService.listDonations,
);

router.get(
  "/:donationId",
  validation(validators.donationIdParamsSchema),
  donationService.getDonationById,
);

router.patch(
  "/:donationId",
  authorization(RoleEnum.Donor),
  validation(validators.updateDonationSchema),
  donationService.updateDonation,
);

// إلغاء التبرع مع سبب، والتبرع بيفضل ظاهر في تبرعاتي بحالة Cancelled
router.patch(
  "/:donationId/cancel",
  authorization(RoleEnum.Donor),
  validation(validators.cancelDonationSchema),
  donationService.cancelDonation,
);

router.delete(
  "/:donationId",
  authorization(RoleEnum.Donor),
  validation(validators.donationIdParamsSchema),
  donationService.deleteDonation,
);

export default router;
