import { z } from "zod";

export const listNotificationSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    unreadOnly: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  }),
};

export const notificationParamsSchema = {
  params: z.strictObject({
    notificationId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};
