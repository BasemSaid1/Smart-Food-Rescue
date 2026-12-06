import { z } from "zod";
import {
  createRequestSchema,
  listRequestSchema,
  rejectRequestSchema,
  requestIdParamsSchema,
} from "./request.validation";

export type ICreateRequestDTO = z.infer<typeof createRequestSchema.body>;
export type IRequestIdParamsDTO = z.infer<typeof requestIdParamsSchema.params>;
export type IRejectRequestDTO = z.infer<typeof rejectRequestSchema.body>;
export type IListRequestDTO = z.infer<typeof listRequestSchema.query>;
