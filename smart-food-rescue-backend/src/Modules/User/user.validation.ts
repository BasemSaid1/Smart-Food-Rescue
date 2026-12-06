import { z } from "zod";

export const userIdParamsSchema = {
  params: z.strictObject({
    userId: z
      .string({ error: "User ID must be Required" })
      .regex(/^[0-9a-fA-F]{24}$/, { error: "Invalid ID format" }),
  }),
};

export const updateProfileSchema = {
  body: z
    .strictObject({
      firstName: z.string().min(3).max(25).optional(),
      lastName: z.string().min(3).max(25).optional(),
      phone: z
        .string()
        .regex(/^\+?\d{10,15}$/, { error: "Invalid phone number" })
        .optional(),
      address: z.string().min(3).max(250).optional(),
      organizationName: z.string().min(3).max(120).optional(),
      registrationNumber: z.string().min(3).max(60).optional(),
      capacityKg: z.number().min(0).max(100000).optional(),
      acceptedCategories: z
        .array(
          z.enum(["Cooked", "Bakery", "Produce", "Dairy", "Canned", "Other"]),
        )
        .max(6)
        .optional(),
      location: z
        .object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
        })
        .optional(),
      notificationEnabled: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Nothing to update",
    }),
};

export const listCharitiesSchema = {
  query: z.object({
    q: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};
