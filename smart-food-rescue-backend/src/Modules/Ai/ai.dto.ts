import { z } from "zod";
import { classifySchema, recommendationSchema } from "./ai.validation";

export type IRecommendationDTO = z.infer<typeof recommendationSchema.body>;
export type IClassifyDTO = z.infer<typeof classifySchema.body>;
