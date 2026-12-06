import { z } from "zod";
import {
  listAdminDonationsSchema,
  listAdminRequestsSchema,
  listUsersSchema,
  userIdParamsSchema,
  verifyCharitySchema,
} from "./admin.validation";

export type IUserIdParamsDTO = z.infer<typeof userIdParamsSchema.params>;
export type IVerifyCharityDTO = z.infer<typeof verifyCharitySchema.body>;
export type IListUsersDTO = z.infer<typeof listUsersSchema.query>;
export type IListAdminDonationsDTO = z.infer<
  typeof listAdminDonationsSchema.query
>;
export type IListAdminRequestsDTO = z.infer<
  typeof listAdminRequestsSchema.query
>;
