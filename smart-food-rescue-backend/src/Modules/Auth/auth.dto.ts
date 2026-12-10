import { z } from "zod";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from "./auth.validation";

export type ISignupDTO = z.infer<typeof signupSchema.body>;
export type ILoginDTO = z.infer<typeof loginSchema.body>;
export type IVerifyEmailDTO = z.infer<typeof verifyEmailSchema.body>;
export type IForgotPasswordDTO = z.infer<typeof forgotPasswordSchema.body>;
export type IResetPasswordDTO = z.infer<typeof resetPasswordSchema.body>;
