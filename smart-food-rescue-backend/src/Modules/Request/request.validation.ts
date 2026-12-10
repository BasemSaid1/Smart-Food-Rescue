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

export const pickupRequestSchema = {
  params: z.strictObject({
    requestId: z
      .string({ error: "Request ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
  // كود الاستلام اللي المتبرع بيديه للجمعية وقت الاستلام
  body: z.strictObject({
    code: z
      .string({ error: "Pickup code is required" })
      .regex(/^\d{4}$/, { error: "Pickup code is 4 digits" }),
  }),
};

export const rateRequestSchema = {
  params: z.strictObject({
    requestId: z
      .string({ error: "Request ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
  body: z.strictObject({
    stars: z.coerce
      .number({ error: "Stars must be a number" })
      .int()
      .min(1, { error: "Stars must be from 1 to 5" })
      .max(5, { error: "Stars must be from 1 to 5" }),
    comment: z.string().trim().max(300).optional(),
  }),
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
