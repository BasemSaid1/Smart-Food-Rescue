import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
} from "../../Utils/enums/donation.enum";
import { toMeals } from "../../Utils/constants/impact";

export interface IDonation {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  category: FoodCategoryEnum;
  quantityKg: number;
  pickupAddress: string;
  location: { lat: number; lng: number };
  availableFrom: Date;
  expiresAt: Date;
  images?: string[];
  status: DonationStatusEnum;
  createdBy: Types.ObjectId;
  acceptedBy?: Types.ObjectId;
  completedAt?: Date;
  freezedAt?: Date;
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
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
  },
);

// الوجبات المحسوبة من الوزن (تقدير تعليمي)
donationSchema
  .virtual("meals")
  .get(function (this: IDonation) {
    return toMeals(this.quantityKg);
  });

donationSchema.index({ createdBy: 1, createdAt: -1 });
donationSchema.index({ status: 1, expiresAt: 1 });
donationSchema.index({ "location.lat": 1, "location.lng": 1 });

export const DonationModel: Model<IDonation> = model<IDonation>(
  "Donation",
  donationSchema,
);

export type HDonationDocument = HydratedDocument<IDonation>;
