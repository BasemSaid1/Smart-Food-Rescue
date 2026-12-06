import { z } from "zod";
import {
  listAdminDonationsSchema,
  listAdminRequestsSchema,
  listUsersSchema,
  userIdParamsSchema,
} from "./admin.validation";

export type IUserIdParamsDTO = z.infer<typeof userIdParamsSchema.params>;
export type IListUsersDTO = z.infer<typeof listUsersSchema.query>;
export type IListAdminDonationsDTO = z.infer<
  typeof listAdminDonationsSchema.query
>;
export type IListAdminRequestsDTO = z.infer<
  typeof listAdminRequestsSchema.query
>;
