import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import { RequestStatusEnum } from "../../Utils/enums/donation.enum";

export interface IRequestTimeline {
  status: RequestStatusEnum;
  at: Date;
  by?: Types.ObjectId;
  note?: string;
}

export interface IFoodRequest {
  _id: Types.ObjectId;
  donationId: Types.ObjectId;
  charityId: Types.ObjectId;
  donorId: Types.ObjectId;
  status: RequestStatusEnum;
  // مفتاح فريد للطلب المفتوح: تبرع + جمعية. بيتشال لما الطلب يتقفل
  // عشان الفهرس الفريد يمنع طلبين مفتوحين لنفس الجمعية على نفس التبرع
  openKey?: string;
  note?: string;
  rejectionReason?: string;
  timeline: IRequestTimeline[];
  createdAt: Date;
  updatedAt?: Date;
}

const timelineSchema = new Schema<IRequestTimeline>(
  {
    status: {
      type: String,
      enum: Object.values(RequestStatusEnum),
      required: true,
    },
    at: { type: Date, required: true, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: "User" },
    note: String,
  },
  { _id: false },
);

export const requestSchema = new Schema<IFoodRequest>(
  {
    donationId: {
      type: Schema.Types.ObjectId,
      ref: "Donation",
      required: true,
    },
    charityId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    donorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: Object.values(RequestStatusEnum),
      default: RequestStatusEnum.Pending,
    },
    openKey: { type: String },
    note: { type: String, trim: true, maxlength: 500 },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true },
);

// طلب واحد مفتوح لكل جمعية على نفس التبرع
requestSchema.index({ donationId: 1, charityId: 1, status: 1 });
// طلب مفتوح واحد بالكتير لكل (تبرع، جمعية) - الضمان على مستوى الداتابيز
requestSchema.index({ openKey: 1 }, { unique: true, sparse: true });
requestSchema.index({ charityId: 1, createdAt: -1 });
requestSchema.index({ donorId: 1, createdAt: -1 });

export const RequestModel: Model<IFoodRequest> = model<IFoodRequest>(
  "FoodRequest",
  requestSchema,
);

export type HRequestDocument = HydratedDocument<IFoodRequest>;
