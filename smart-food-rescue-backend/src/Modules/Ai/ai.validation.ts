import { z } from "zod";

export const recommendationSchema = {
  body: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};

export const classifySchema = {
  body: z.strictObject({
    title: z.string().trim().max(120).optional(),
    description: z
      .string({ error: "Description must be Required" })
      .trim()
      .min(10, { error: "Write at least 10 characters about the food" })
      .max(1000),
  }),
};
