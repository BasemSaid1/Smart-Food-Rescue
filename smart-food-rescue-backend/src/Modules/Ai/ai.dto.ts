import { z } from "zod";
import { recommendationSchema } from "./ai.validation";

export type IRecommendationDTO = z.infer<typeof recommendationSchema.body>;
