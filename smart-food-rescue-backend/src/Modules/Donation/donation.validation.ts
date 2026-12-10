import { z } from "zod";
import { isoInstant } from "../../Utils/dates/iso-date";

const categorySchema = z.enum([
  "Cooked",
  "Bakery",
  "Produce",
  "Dairy",
  "Canned",
  "Other",
]);

const storageTypeSchema = z.enum(["Ambient", "Chilled", "Frozen"]);

const tagsSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      return value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
    }

    return value;
  },
  z.array(z.string().trim().min(2).max(30)).max(6, { error: "At most 6 tags" }),
);

const donationBodySchema = z.strictObject({
  title: z
    .string({ error: "Title must be Required" })
    .min(3, { error: "Title must be at least 3 characters" })
    .max(120, { error: "Title must be at most 120 characters" }),
  description: z.string().max(1000).optional(),
  category: categorySchema,
  categorySource: z.enum(["Donor", "Gemini"]).optional(),
  tags: tagsSchema.optional(),
  quantityKg: z.coerce
    .number({ error: "Quantity must be a number" })
    .min(0.1, { error: "Quantity must be at least 0.1 kg" })
    .max(10000),
  pickupAddress: z
    .string({ error: "Pickup address must be Required" })
    .min(3, { error: "Pickup address must be at least 3 characters" })
    .max(250),
  lat: z.coerce.number({ error: "Latitude must be a number" }).min(-90).max(90),
  lng: z.coerce
    .number({ error: "Longitude must be a number" })
    .min(-180)
    .max(180),
  preparedAt: isoInstant("Invalid preparedAt date"),
  storageType: storageTypeSchema,
  availableFrom: isoInstant("Invalid availableFrom date"),
  expiresAt: isoInstant("Invalid expiresAt date"),
});

export const createDonationSchema = {
  body: donationBodySchema.superRefine((data, ctx) => {
    if (data.preparedAt.getTime() > Date.now()) {
      ctx.addIssue({
        code: "custom",
        path: ["preparedAt"],
        message: "preparedAt cannot be in the future",
      });
    }

    if (data.expiresAt.getTime() <= data.availableFrom.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "expiresAt must be after availableFrom",
      });
    }

    if (data.availableFrom.getTime() < data.preparedAt.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["availableFrom"],
        message: "availableFrom cannot be before preparedAt",
      });
    }
  }),
};

export const updateDonationSchema = {
  params: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
  body: z
    .strictObject({
      title: z.string().min(3).max(120).optional(),
      description: z.string().max(1000).optional(),
      category: categorySchema.optional(),
      categorySource: z.enum(["Donor", "Gemini"]).optional(),
      tags: tagsSchema.optional(),
      quantityKg: z.coerce.number().min(0.1).max(10000).optional(),
      pickupAddress: z.string().min(3).max(250).optional(),
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
      preparedAt: isoInstant().optional(),
      storageType: storageTypeSchema.optional(),
      availableFrom: isoInstant().optional(),
      expiresAt: isoInstant().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Nothing to update",
    })
    .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
      path: ["lat"],
      message: "lat and lng must be sent together",
    }),
};

export const cancelDonationSchema = {
  params: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
  body: z.strictObject({
    reason: z
      .string({ error: "A cancellation reason is required" })
      .trim()
      .min(3, { error: "Reason must be at least 3 characters" })
      .max(300),
  }),
};

export const donationIdParamsSchema = {
  params: z.strictObject({
    donationId: z
      .string({ error: "Donation ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};

export const listDonationsSchema = {
  query: z.object({
    q: z.string().trim().max(120).optional(),
    category: categorySchema.optional(),
    storageType: storageTypeSchema.optional(),
    status: z
      .enum(["Available", "Reserved", "Completed", "Expired", "Cancelled"])
      .optional(),
    minQuantity: z.coerce.number().min(0).optional(),
    maxQuantity: z.coerce.number().min(0).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(0.1).max(500).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};
