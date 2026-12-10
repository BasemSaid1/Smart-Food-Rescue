import { validation } from "../../Middlewares/validation.middleware";
import authService from "./auth.service";
import * as validators from "../Auth/auth.validation";
import { Router } from "express";
import { authentication } from "../../Middlewares/authentication.middleware";
import {
  loginLimiter,
  passwordResetLimiter,
  refreshLimiter,
  signupLimiter,
  verifyEmailLimiter,
} from "../../Utils/rate-limit/limiters";

const router = Router();

router.post(
  "/signup",
  signupLimiter,
  validation(validators.signupSchema),
  authService.signup,
);

router.post(
  "/login",
  loginLimiter,
  validation(validators.loginSchema),
  authService.login,
);

// التوكن بيتقرأ من الكوكي أو البودي جوه الـ service
router.post("/refresh-token", refreshLimiter, authService.refreshToken);

router.post("/logout", authService.logout);

router.post(
  "/verify-email",
  verifyEmailLimiter,
  validation(validators.verifyEmailSchema),
  authService.verifyEmail,
);

// إعادة إرسال الكود لحساب مسجل
router.post(
  "/resend-verification",
  authentication(),
  verifyEmailLimiter,
  authService.resendVerification,
);

router.post(
  "/forgot-password",
  passwordResetLimiter,
  validation(validators.forgotPasswordSchema),
  authService.forgotPassword,
);

router.post(
  "/reset-password",
  passwordResetLimiter,
  validation(validators.resetPasswordSchema),
  authService.resetPassword,
);

export default router;
