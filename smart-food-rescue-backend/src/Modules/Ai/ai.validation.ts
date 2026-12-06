import { z } from "zod";

export const recommendationSchema = {
  body: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};
