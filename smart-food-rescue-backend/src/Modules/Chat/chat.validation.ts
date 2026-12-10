import { z } from "zod";
import { isoInstant } from "../../Utils/dates/iso-date";

const requestIdParam = z.strictObject({
  requestId: z
    .string({ error: "Request ID must be Required" })
    .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
});

export const chatParamsSchema = {
  params: requestIdParam,
};

// آخر الرسايل: بنقدر نطلب اللي قبل وقت معين (تحميل الأقدم)
export const listChatSchema = {
  params: requestIdParam,
  query: z.object({
    before: isoInstant("Invalid date").optional(),
    limit: z.coerce.number().int().min(1).max(50).default(30),
  }),
};

export const sendMessageSchema = {
  params: requestIdParam,
  body: z.strictObject({
    body: z
      .string({ error: "Message must be Required" })
      .trim()
      .min(1, { error: "Message must be Required" })
      .max(1000, { error: "Message must be at most 1000 characters" }),
  }),
};

export const markReadSchema = {
  params: requestIdParam,
};
