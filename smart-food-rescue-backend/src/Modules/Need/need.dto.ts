import { z } from "zod";
import { saveNeedSchema } from "./need.validation";

export type ISaveNeedDTO = z.infer<typeof saveNeedSchema.body>;
