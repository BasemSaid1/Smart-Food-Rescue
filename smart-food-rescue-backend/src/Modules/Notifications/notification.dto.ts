import { z } from "zod";
import {
  listNotificationSchema,
  notificationParamsSchema,
} from "./notification.validation";

export type IListNotificationDTO = z.infer<typeof listNotificationSchema.query>;
export type INotificationParamsDTO = z.infer<
  typeof notificationParamsSchema.params
>;
