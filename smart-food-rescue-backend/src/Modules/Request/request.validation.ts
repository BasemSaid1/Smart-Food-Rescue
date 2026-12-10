import { z } from "zod";
import { isoInstant } from "../../Utils/dates/iso-date";

const requestIdParam = z.strictObject({
  requestId: z
    .string({ error: "Request ID must be Required" })
    .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
});

export const createRequestSchema = {
  body: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
    note: z.string().max(500).optional(),
  }),
};

export const requestIdParamsSchema = {
  params: requestIdParam,
};

export const rejectRequestSchema = {
  params: requestIdParam,
  // الفرونت ممكن يبعت من غير body، فالـ body نفسه اختياري
  body: z
    .strictObject({
      reason: z.string().max(500).optional(),
    })
    .optional(),
};

export const pickupRequestSchema = {
  params: requestIdParam,
  // كود الاستلام اللي المتبرع بيديه للجمعية وقت الاستلام
  body: z.strictObject({
    code: z
      .string({ error: "Pickup code is required" })
      .regex(/^\d{4}$/, { error: "Pickup code is 4 digits" }),
  }),
};

// موعد الاستلام اللي الجمعية بتقترحه
export const schedulePickupSchema = {
  params: requestIdParam,
  body: z.strictObject({
    scheduledAt: isoInstant("Scheduled time must be a valid date"),
    windowMinutes: z.coerce
      .number()
      .int()
      .min(15, { error: "windowMinutes must be between 15 and 240" })
      .max(240, { error: "windowMinutes must be between 15 and 240" })
      .default(60),
    note: z.string().trim().max(300).optional(),
  }),
};

export const confirmPickupSchema = {
  params: requestIdParam,
};

// إثبات الاستلام: الصور بتيجي من multer والملاحظة من الـ body
export const proofSchema = {
  params: requestIdParam,
  body: z
    .object({
      note: z.string().trim().max(300).optional(),
    })
    .optional(),
};

export const deliverRequestSchema = {
  params: requestIdParam,
  body: z
    .object({
      note: z.string().trim().max(300).optional(),
    })
    .optional(),
};

export const cancelRequestSchema = {
  params: requestIdParam,
  body: z
    .strictObject({
      reason: z
        .string({ error: "A cancellation reason is required" })
        .trim()
        .min(3, { error: "Reason must be at least 3 characters" })
        .max(300),
    })
    .optional(),
};

export const rateRequestSchema = {
  params: requestIdParam,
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
