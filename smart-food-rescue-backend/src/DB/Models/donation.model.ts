import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import {
  CategorySourceEnum,
  DonationStatusEnum,
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../../Utils/enums/donation.enum";
import { toMeals } from "../../Utils/constants/impact";

export interface IDonation {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  category: FoodCategoryEnum;
  categorySource?: CategorySourceEnum;
  tags?: string[];
  quantityKg: number;
  pickupAddress: string;
  location: { lat: number; lng: number };
  // نفس الموقع بصيغة GeoJSON للبحث الجغرافي الحقيقي ($geoNear)
  geo?: { type: "Point"; coordinates: [number, number] };
  preparedAt: Date;
  storageType: StorageTypeEnum;
  availableFrom: Date;
  expiresAt: Date;
  images?: string[];
  status: DonationStatusEnum;
  createdBy: Types.ObjectId;
  acceptedBy?: Types.ObjectId;
  completedAt?: Date;
  freezedAt?: Date;
  // إلغاء التبرع من المتبرع مع السبب (بيظهر في سجل الإدارة)
  cancelledAt?: Date;
  cancellationReason?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export const donationSchema = new Schema<IDonation>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: { type: String, trim: true, maxlength: 1000 },
    category: {
      type: String,
      enum: Object.values(FoodCategoryEnum),
      default: FoodCategoryEnum.Other,
    },
    categorySource: {
      type: String,
      enum: Object.values(CategorySourceEnum),
      default: CategorySourceEnum.Donor,
    },
    // وسوم منظمة يرجعها الذكاء الاصطناعي من وصف التبرع
    tags: [{ type: String, trim: true, maxlength: 30 }],
    quantityKg: { type: Number, required: true, min: 0.1, max: 10000 },
    pickupAddress: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 250,
    },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    geo: {
      type: { type: String, enum: ["Point"] },
      coordinates: { type: [Number] },
    },
    // وقت تحضير الطعام: الأساس اللي بيتحسب عليه الحد الآمن للتخزين
    preparedAt: { type: Date, required: true, default: Date.now },
    storageType: {
      type: String,
      enum: Object.values(StorageTypeEnum),
      default: StorageTypeEnum.Ambient,
    },
    availableFrom: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    images: [{ type: String }],
    status: {
      type: String,
      enum: Object.values(DonationStatusEnum),
      default: DonationStatusEnum.Available,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    acceptedBy: { type: Schema.Types.ObjectId, ref: "User" },
    completedAt: Date,
    freezedAt: Date,
    cancelledAt: Date,
    cancellationReason: { type: String, trim: true, maxlength: 300 },
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
  },
);

// النقطة الجغرافية بتتبني دايمًا من location لو مش مبعوتة
donationSchema.pre("validate", function () {
  const coordinates = this.geo?.coordinates;

  if (this.location && (!coordinates || coordinates.length !== 2)) {
    this.geo = {
      type: "Point",
      coordinates: [this.location.lng, this.location.lat],
    };
  }
});

// الوجبات المحسوبة من الوزن (تقدير تعليمي)
donationSchema
  .virtual("meals")
  .get(function (this: IDonation) {
    return toMeals(this.quantityKg);
  });

donationSchema.index({ createdBy: 1, createdAt: -1 });
donationSchema.index({ status: 1, expiresAt: 1 });
// قوايم الأدمن والتبرعات المتاحة: فلتر بالحالة وترتيب بالأحدث
donationSchema.index({ status: 1, createdAt: -1 });
donationSchema.index({ "location.lat": 1, "location.lng": 1 });
// فهرس جغرافي حقيقي للبحث بالمسافة
donationSchema.index({ geo: "2dsphere" });

export const DonationModel: Model<IDonation> = model<IDonation>(
  "Donation",
  donationSchema,
);

export type HDonationDocument = HydratedDocument<IDonation>;
