import { z } from "zod";
import {
  cancelRequestSchema,
  createRequestSchema,
  deliverRequestSchema,
  listRequestSchema,
  pickupRequestSchema,
  proofSchema,
  rateRequestSchema,
  rejectRequestSchema,
  requestIdParamsSchema,
  schedulePickupSchema,
} from "./request.validation";

export type ICreateRequestDTO = z.infer<typeof createRequestSchema.body>;
export type IRequestIdParamsDTO = z.infer<typeof requestIdParamsSchema.params>;
export type IRejectRequestDTO = z.infer<typeof rejectRequestSchema.body>;
export type IPickupRequestDTO = z.infer<typeof pickupRequestSchema.body>;
export type ISchedulePickupDTO = z.infer<typeof schedulePickupSchema.body>;
export type IProofDTO = z.infer<typeof proofSchema.body>;
export type IDeliverRequestDTO = z.infer<typeof deliverRequestSchema.body>;
export type ICancelRequestDTO = z.infer<typeof cancelRequestSchema.body>;
export type IRateRequestDTO = z.infer<typeof rateRequestSchema.body>;
export type IListRequestDTO = z.infer<typeof listRequestSchema.query>;
