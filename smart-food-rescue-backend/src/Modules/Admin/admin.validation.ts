import { z } from "zod";

export const userIdParamsSchema = {
  params: z.strictObject({
    userId: z
      .string({ error: "User ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};

export const verifyCharitySchema = {
  params: z.strictObject({
    userId: z
      .string({ error: "User ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
  body: z.strictObject({
    status: z.enum(["Approved", "Rejected"], {
      error: "status must be Approved or Rejected",
    }),
    note: z.string().trim().max(300).optional(),
  }),
};

export const listUsersSchema = {
  query: z.object({
    role: z.enum(["Donor", "Charity", "Admin"]).optional(),
    verificationStatus: z.enum(["Pending", "Approved", "Rejected"]).optional(),
    q: z.string().trim().max(120).optional(),
    blocked: z
      .enum(["true", "false"])
      .optional()
      .transform((value) => value === "true"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};

export const listAdminDonationsSchema = {
  query: z.object({
    status: z
      .enum(["Available", "Reserved", "Completed", "Expired", "Cancelled"])
      .optional(),
    q: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};

export const listAdminRequestsSchema = {
  query: z.object({
    status: z
      .enum([
        "Pending",
        "Accepted",
        "Rejected",
        "PickedUp",
        "Delivered",
        "Cancelled",
      ])
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};
