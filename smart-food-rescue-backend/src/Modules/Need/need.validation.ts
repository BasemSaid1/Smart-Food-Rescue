import { z } from "zod";

const categorySchema = z.enum([
  "Cooked",
  "Bakery",
  "Produce",
  "Dairy",
  "Canned",
  "Other",
]);

const areasSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      return value
        .split(",")
        .map((area) => area.trim())
        .filter(Boolean);
    }

    return value;
  },
  z.array(z.string().trim().min(2).max(60)).max(10, { error: "At most 10 areas" }),
);

export const saveNeedSchema = {
  body: z.strictObject({
    foodTypes: z.array(categorySchema).max(6).optional(),
    targetKgPerWeek: z.coerce.number().min(0).max(100000).optional(),
    areas: areasSchema.optional(),
    dailyCapacityKg: z.coerce.number().min(0).max(100000).optional(),
    notes: z.string().trim().max(300).optional(),
    isActive: z.boolean().optional(),
  }),
};
