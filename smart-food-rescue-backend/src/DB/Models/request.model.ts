import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import { RequestStatusEnum } from "../../Utils/enums/donation.enum";
import { RoleEnum } from "../../Utils/enums/user.enum";

export interface IRequestTimeline {
  status: RequestStatusEnum;
  at: Date;
  by?: Types.ObjectId;
  note?: string;
}

export interface IRequestRating {
  stars: number;
  comment?: string;
  by: Types.ObjectId;
  at: Date;
}

// موعد الاستلام: الجمعية بتقترحه والمتبرع بيأكده، والاتنين بيشوفوه في التتبع
export interface IRequestPickup {
  scheduledAt: Date;
  // هامش التسامح بالدقايق حوالين الموعد
  windowMinutes: number;
  note?: string;
  by: Types.ObjectId;
  at: Date;
  confirmedAt?: Date;
  confirmedBy?: Types.ObjectId;
}

// إثبات الاستلام: صورة أو أكتر من مكان التسليم + ملاحظة اختيارية
export interface IRequestProof {
  images: string[];
  note?: string;
  by: Types.ObjectId;
  at: Date;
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
  // كود الاستلام: المتبرع بيقوله للجمعية وقت التسليم (مخفي عن الجمعية في الـ API)
  pickupCode?: string;
  pickupConfirmedAt?: Date;
  // موعد الاستلام المتوقع + إثبات الاستلام بالصور
  pickup?: IRequestPickup;
  proofOfDelivery?: IRequestProof;
  // إلغاء الطلب: مين لغاه وليه
  cancelledBy?: Types.ObjectId;
  cancelledByRole?: RoleEnum;
  cancellationReason?: string;
  cancelledAt?: Date;
  // تقييم المتبرع للجمعية بعد التسليم
  rating?: IRequestRating;
  timeline: IRequestTimeline[];
  createdAt: Date;
  updatedAt?: Date;
}

const ratingSchema = new Schema<IRequestRating>(
  {
    stars: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 300 },
    by: { type: Schema.Types.ObjectId, ref: "User", required: true },
    at: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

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

const pickupSchema = new Schema<IRequestPickup>(
  {
    scheduledAt: { type: Date, required: true },
    windowMinutes: { type: Number, required: true, min: 15, max: 240 },
    note: { type: String, trim: true, maxlength: 300 },
    by: { type: Schema.Types.ObjectId, ref: "User", required: true },
    at: { type: Date, required: true, default: Date.now },
    confirmedAt: Date,
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false },
);

const proofSchema = new Schema<IRequestProof>(
  {
    images: { type: [String], default: [] },
    note: { type: String, trim: true, maxlength: 300 },
    by: { type: Schema.Types.ObjectId, ref: "User", required: true },
    at: { type: Date, required: true, default: Date.now },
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
    // select: false: كود الاستلام مايرجعش في أي استعلام عادي، بيتقرأ بـ +pickupCode
    pickupCode: { type: String, select: false },
    pickupConfirmedAt: Date,
    pickup: { type: pickupSchema },
    proofOfDelivery: { type: proofSchema },
    cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
    cancelledByRole: { type: String, enum: Object.values(RoleEnum) },
    cancellationReason: { type: String, trim: true, maxlength: 300 },
    cancelledAt: Date,
    rating: { type: ratingSchema },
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
requestSchema.index({ "rating.stars": 1 });
// قوايم الطلبات المتكررة: فلتر بالحالة وترتيب بالأحدث، وطلبات تبرع معين
requestSchema.index({ status: 1, createdAt: -1 });
requestSchema.index({ donationId: 1, status: 1 });
// مواعيد الاستلام القادمة، لمتابعة الاستلامات المتأخرة
requestSchema.index({ status: 1, "pickup.scheduledAt": 1 });

export const RequestModel: Model<IFoodRequest> = model<IFoodRequest>(
  "FoodRequest",
  requestSchema,
);

export type HRequestDocument = HydratedDocument<IFoodRequest>;
