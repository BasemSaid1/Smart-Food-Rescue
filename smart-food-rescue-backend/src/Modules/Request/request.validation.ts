import { z } from "zod";

export const createRequestSchema = {
  body: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
    note: z.string().max(500).optional(),
  }),
};

export const requestIdParamsSchema = {
  params: z.strictObject({
    requestId: z
      .string({ error: "Request ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};

export const rejectRequestSchema = {
  params: z.strictObject({
    requestId: z
      .string({ error: "Request ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
  // الفرونت ممكن يبعت من غير body، فالـ body نفسه اختياري
  body: z
    .strictObject({
      reason: z.string().max(500).optional(),
    })
    .optional(),
};

export const listRequestSchema = {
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
