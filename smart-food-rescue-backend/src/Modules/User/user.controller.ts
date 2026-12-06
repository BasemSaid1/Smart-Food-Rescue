import { validation } from "../../Middlewares/validation.middleware";
import userService from "./user.service";
import * as validators from "../User/user.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import { RoleEnum } from "../../Utils/enums/user.enum";

const router = Router();
router.use(authentication());

router.get("/profile", userService.getProfile);

router.patch(
  "/profile",
  validation(validators.updateProfileSchema),
  userService.updateProfile,
);

router.get(
  "/charities",
  validation(validators.listCharitiesSchema),
  userService.listCharities,
);

router.get(
  "/:userId",
  authorization(RoleEnum.Admin),
  validation(validators.userIdParamsSchema),
  userService.getUserById,
);

export default router;
