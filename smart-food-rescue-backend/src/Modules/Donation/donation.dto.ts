import { z } from "zod";
import {
  cancelDonationSchema,
  createDonationSchema,
  donationIdParamsSchema,
  listDonationsSchema,
  updateDonationSchema,
} from "./donation.validation";

export type ICreateDonationDTO = z.infer<typeof createDonationSchema.body>;
export type IUpdateDonationDTO = z.infer<typeof updateDonationSchema.body>;
export type IDonationIdParamsDTO = z.infer<
  typeof donationIdParamsSchema.params
>;
export type IListDonationsDTO = z.infer<typeof listDonationsSchema.query>;
export type ICancelDonationDTO = z.infer<typeof cancelDonationSchema.body>;
