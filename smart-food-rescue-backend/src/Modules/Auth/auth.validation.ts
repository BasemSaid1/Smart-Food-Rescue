import { z } from "zod";

const passwordSchema = z
  .string({ error: "Password must be Required" })
  .min(8, { error: "Password must be at least 8 characters" })
  .max(64, { error: "Password must be at most 64 characters" });

const locationSchema = z.object({
  lat: z.number({ error: "Latitude must be a number" }).min(-90).max(90),
  lng: z.number({ error: "Longitude must be a number" }).min(-180).max(180),
});

export const loginSchema = {
  body: z.strictObject({
    email: z.email({ error: "Invalid Email Address" }),
    password: passwordSchema,
  }),
};

// export const confirmEmailSchema = {
//   body: z.strictObject({
//     email: z.email({ error: "Invalid Email Address" }),
//     otp: z.string().regex(/^\d{6}$/, { error: "Invalid OTP" }),
//   }),
// };

export const signupSchema = {
  body: z
    .strictObject({
      firstName: z
        .string({ error: "First name must be Required" })
        .min(3, { error: "First name must be at least 3 characters" })
        .max(25, { error: "First name must be at most 25 characters" }),
      lastName: z
        .string({ error: "Last name must be Required" })
        .min(3, { error: "Last name must be at least 3 characters" })
        .max(25, { error: "Last name must be at most 25 characters" }),
      email: z.email({ error: "Invalid Email Address" }),
      password: passwordSchema,
      confirmPassword: z
        .string({ error: "confirmPassword must be Required" })
        .min(8, { error: "confirmPassword must be at least 8 characters" })
        .max(64, { error: "confirmPassword must be at most 64 characters" }),
      role: z.enum(["Donor", "Charity"], { error: "Invalid Role" }),
      phone: z
        .string()
        .regex(/^\+?\d{10,15}$/, { error: "Invalid phone number" })
        .optional(),
      address: z.string().min(3).max(250).optional(),
      organizationName: z.string().min(3).max(120).optional(),
      registrationNumber: z.string().min(3).max(60).optional(),
      capacityKg: z.coerce.number().min(0).max(100000).optional(),
      acceptedCategories: z
        .array(
          z.enum(["Cooked", "Bakery", "Produce", "Dairy", "Canned", "Other"]),
        )
        .max(6)
        .optional(),
      location: locationSchema.optional(),
    })
    .superRefine((data, ctx) => {
      if (data.confirmPassword !== data.password) {
        ctx.addIssue({
          code: "custom",
          path: ["confirmPassword"],
          message: "password missmatch",
        });
      }
      if (data.role === "Charity" && !data.organizationName) {
        ctx.addIssue({
          code: "custom",
          path: ["organizationName"],
          message: "Organization name is required for charities",
        });
      }
    }),
};

export const verifyEmailSchema = {
  body: z.strictObject({
    email: z.email({ error: "Invalid Email Address" }),
    code: z
      .string({ error: "Verification code is required" })
      .regex(/^\d{6}$/, { error: "Verification code is 6 digits" }),
  }),
};

export const forgotPasswordSchema = {
  body: z.strictObject({
    email: z.email({ error: "Invalid Email Address" }),
  }),
};

export const resetPasswordSchema = {
  body: z
    .strictObject({
      token: z
        .string({ error: "Reset token must be Required" })
        .regex(/^[0-9a-f]{64}$/, { error: "Invalid reset token" }),
      password: passwordSchema,
      confirmPassword: z
        .string({ error: "confirmPassword must be Required" })
        .min(8, { error: "confirmPassword must be at least 8 characters" })
        .max(64, { error: "confirmPassword must be at most 64 characters" }),
    })
    .superRefine((data, ctx) => {
      if (data.confirmPassword !== data.password) {
        ctx.addIssue({
          code: "custom",
          path: ["confirmPassword"],
          message: "password missmatch",
        });
      }
    }),
};
