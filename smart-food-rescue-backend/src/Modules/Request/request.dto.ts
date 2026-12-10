import { z } from "zod";
import {
  createRequestSchema,
  listRequestSchema,
  pickupRequestSchema,
  rateRequestSchema,
  rejectRequestSchema,
  requestIdParamsSchema,
} from "./request.validation";

export type ICreateRequestDTO = z.infer<typeof createRequestSchema.body>;
export type IRequestIdParamsDTO = z.infer<typeof requestIdParamsSchema.params>;
export type IRejectRequestDTO = z.infer<typeof rejectRequestSchema.body>;
export type IPickupRequestDTO = z.infer<typeof pickupRequestSchema.body>;
export type IRateRequestDTO = z.infer<typeof rateRequestSchema.body>;
export type IListRequestDTO = z.infer<typeof listRequestSchema.query>;
