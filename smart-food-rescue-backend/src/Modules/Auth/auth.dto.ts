import { z } from "zod";
import {
  confirmEmailSchema,
  loginSchema,
  signupSchema,
} from "./auth.validation";

export type ISignupDTO = z.infer<typeof signupSchema.body>;
export type IConfirmEmailDTO = z.infer<typeof confirmEmailSchema.body>;
export type ILoginDTO = z.infer<typeof loginSchema.body>;
