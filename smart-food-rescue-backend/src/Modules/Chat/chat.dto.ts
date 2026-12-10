import { z } from "zod";
import {
  chatParamsSchema,
  listChatSchema,
  sendMessageSchema,
} from "./chat.validation";

export type IChatParamsDTO = z.infer<typeof chatParamsSchema.params>;
export type IListChatDTO = z.infer<typeof listChatSchema.query>;
export type ISendMessageDTO = z.infer<typeof sendMessageSchema.body>;
