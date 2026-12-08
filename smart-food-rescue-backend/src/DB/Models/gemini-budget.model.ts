import { model, Model, Schema } from "mongoose";

// عداد نداءات Gemini لكل مستخدم في الساعة، مخزن في مونجو عشان يفضل بعد إعادة
// تشغيل السيرفر ويتشارك بين أكتر من instance. مونجو بيمسح القديم لوحده.
export interface IGeminiBudget {
  _id: string;
  count: number;
  resetAt: Date;
}

const geminiBudgetSchema = new Schema<IGeminiBudget>({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  resetAt: { type: Date, required: true },
});

geminiBudgetSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const GeminiBudgetModel: Model<IGeminiBudget> = model<IGeminiBudget>(
  "GeminiBudget",
  geminiBudgetSchema,
);
