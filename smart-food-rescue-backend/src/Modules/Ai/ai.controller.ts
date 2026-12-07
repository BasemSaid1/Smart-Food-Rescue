import { validation } from "../../Middlewares/validation.middleware";
import aiService from "./ai.service";
import * as validators from "../Ai/ai.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import { RoleEnum } from "../../Utils/enums/user.enum";
import { aiLimiter } from "../../Utils/rate-limit/limiters";

const router = Router();
router.use(authentication(), aiLimiter);

router.post(
  "/classify",
  authorization(RoleEnum.Donor, RoleEnum.Admin),
  validation(validators.classifySchema),
  aiService.classifyDonation,
);

router.post(
  "/recommendations",
  authorization(RoleEnum.Donor, RoleEnum.Admin),
  validation(validators.recommendationSchema),
  aiService.recommendCharities,
);

router.get(
  "/donations",
  authorization(RoleEnum.Charity),
  aiService.recommendDonations,
);

export default router;
