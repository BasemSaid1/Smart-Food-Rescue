import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import { FoodCategoryEnum } from "../../Utils/enums/donation.enum";

// بروفايل احتياج الجمعية: إيه اللي محتاجاه، قد إيه، وفين.
// المطابقة الذكية بتقراه مع المسافة والسعة عشان ترتب التبرعات للجمعية.
export interface ICharityNeed {
  _id: Types.ObjectId;
  charityId: Types.ObjectId;
  // أنواع الطعام اللي الجمعية محتاجاها
  foodTypes: FoodCategoryEnum[];
  // كمية مستهدفة في الأسبوع بالكيلو
  targetKgPerWeek?: number;
  // مناطق الخدمة: أسماء مناطق بتتقارن مع عنوان الاستلام
  areas: string[];
  // أقصى كمية تقدر تستوعبها في اليوم
  dailyCapacityKg?: number;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

export const charityNeedSchema = new Schema<ICharityNeed>(
  {
    charityId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    foodTypes: {
      type: [{ type: String, enum: Object.values(FoodCategoryEnum) }],
      default: [],
    },
    targetKgPerWeek: { type: Number, min: 0, max: 100000 },
    areas: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      default: [],
    },
    dailyCapacityKg: { type: Number, min: 0, max: 100000 },
    notes: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

charityNeedSchema.index({ isActive: 1 });

export const CharityNeedModel: Model<ICharityNeed> = model<ICharityNeed>(
  "CharityNeed",
  charityNeedSchema,
);

export type HCharityNeedDocument = HydratedDocument<ICharityNeed>;
