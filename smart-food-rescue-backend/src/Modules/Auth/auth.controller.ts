import { validation } from "../../Middlewares/validation.middleware";
import authService from "./auth.service";
import * as validators from "../Auth/auth.validation";
import { Router } from "express";
import { authentication } from "../../Middlewares/authentication.middleware";
import { TokenTypeEnum } from "../../Utils/security/token";

const router = Router();

router.post("/signup", validation(validators.signupSchema), authService.signup);
router.post("/login", validation(validators.loginSchema), authService.login);

// router.patch(
//   "/confirmEmail",
//   validation(validators.confirmEmailSchema),
//   authService.confirmEmail,
// );

router.post(
  "/refresh-token",
  authentication(TokenTypeEnum.Refresh),
  authService.refreshToken,
);

export default router;
