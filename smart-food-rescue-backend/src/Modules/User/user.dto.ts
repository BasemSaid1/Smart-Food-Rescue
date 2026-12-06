import { z } from "zod";
import {
  listCharitiesSchema,
  updateProfileSchema,
  userIdParamsSchema,
} from "./user.validation";

export type IUserIdParamsDTO = z.infer<typeof userIdParamsSchema.params>;
export type IUpdateProfileDTO = z.infer<typeof updateProfileSchema.body>;
export type IListCharitiesDTO = z.infer<typeof listCharitiesSchema.query>;
