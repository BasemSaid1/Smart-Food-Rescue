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
  uploadLimits,
} from "../../Utils/multer/local.multer";
import { RoleEnum } from "../../Utils/enums/user.enum";

const router = Router();
router.use(authentication());

router.post(
  "/",
  authorization(RoleEnum.Donor),
  localFileUpload({
    validation: uploadLimits.donationImages.mimetypes,
    maxSizeMB: uploadLimits.donationImages.maxSizeMB,
    folder: "donations",
  }).array("images", uploadLimits.donationImages.maxFiles),
  validation(validators.createDonationSchema),
  donationService.createDonation,
);

router.get(
  "/my",
  authorization(RoleEnum.Donor),
  donationService.myDonations,
);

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

router.delete(
  "/:donationId",
  authorization(RoleEnum.Donor),
  validation(validators.donationIdParamsSchema),
  donationService.deleteDonation,
);

export default router;
