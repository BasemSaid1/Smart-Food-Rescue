import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import {
  GenderEnum,
  RoleEnum,
  VerificationStatusEnum,
} from "../../Utils/enums/user.enum";
import { FoodCategoryEnum } from "../../Utils/enums/donation.enum";
import { generateHash } from "../../Utils/security/hash";

export interface IUser {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  userName?: string;

  email: string;
  // confirmEmailOTP?: string;
  confirmedAt?: Date;
  // كود تأكيد الإيميل: بنخزن الهاش بس
  emailVerificationCodeHash?: string;
  emailVerificationExpiresAt?: Date;

  password: string;
  resetPasswordOTP?: string;
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date;

  phone?: string;
  address?: string;

  gender: GenderEnum;
  role: RoleEnum;

  // بيانات الجمعية
  organizationName?: string;
  registrationNumber?: string;
  capacityKg?: number;
  // أنواع الطعام اللي الجمعية بتقبلها (تتحكم في المطابقة)
  acceptedCategories?: FoodCategoryEnum[];
  // توثيق الجمعية من الأدمن
  verificationStatus?: VerificationStatusEnum;
  verificationNote?: string;
  verifiedAt?: Date;
  verifiedBy?: Types.ObjectId;

  // موقع المتبرع (نقطة الاستلام) أو مقر الجمعية
  location?: { lat: number; lng: number };
  // نفس الموقع بصيغة GeoJSON عشان البحث الجغرافي للجمعيات يبقى $geoNear
  geo?: { type: "Point"; coordinates: [number, number] };

  blockedAt?: Date;
  notificationEnabled?: boolean;
  lastSeen: Date;

  createdAt: Date;
  updatedAt?: Date;
}

export const userSchema = new Schema<IUser>(
  {
    firstName: { type: String, required: true, minLength: 3, maxLength: 25 },
    lastName: { type: String, required: true, minLength: 3, maxLength: 25 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // confirmEmailOTP: String,
    confirmedAt: Date,
    emailVerificationCodeHash: String,
    emailVerificationExpiresAt: Date,
    password: { type: String, required: true },
    resetPasswordOTP: String,
    // توكن استعادة الباسورد: بنخزن الهاش بس
    resetPasswordTokenHash: String,
    resetPasswordExpiresAt: Date,
    address: String,
    phone: String,
    gender: {
      type: String,
      enum: Object.values(GenderEnum),
      default: GenderEnum.Male,
    },
    role: {
      type: String,
      enum: Object.values(RoleEnum),
      default: RoleEnum.Donor,
    },
    organizationName: String,
    registrationNumber: String,
    capacityKg: Number,
    acceptedCategories: [
      { type: String, enum: Object.values(FoodCategoryEnum) },
    ],
    verificationStatus: {
      type: String,
      enum: Object.values(VerificationStatusEnum),
    },
    verificationNote: { type: String, trim: true, maxlength: 300 },
    verifiedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    location: {
      lat: { type: Number },
      lng: { type: Number },
    },
    geo: {
      type: { type: String, enum: ["Point"] },
      coordinates: { type: [Number] },
    },
    blockedAt: Date,
    notificationEnabled: { type: Boolean, default: true },
    lastSeen: { type: Date },
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: {
      virtuals: true,
      transform(doc, ret: Record<string, unknown>) {
        delete ret.password;
        delete ret.confirmEmailOTP;
        delete ret.emailVerificationCodeHash;
        delete ret.emailVerificationExpiresAt;
        delete ret.resetPasswordOTP;
        delete ret.resetPasswordTokenHash;
        delete ret.resetPasswordExpiresAt;
        return ret;
      },
    },
  },
);

userSchema
  .virtual("userName")
  .set(function (value: string) {
    const [firstName, ...rest] = value.trim().split(/\s+/);
    this.set({ firstName, lastName: rest.join(" ") });
  })
  .get(function (this: IUser) {
    return `${this.firstName} ${this.lastName}`;
  });

// النقطة الجغرافية بتتبني من location لو مش مبعوتة
userSchema.pre("validate", function () {
  const coordinates = this.geo?.coordinates;
  const location = this.location;
  const hasCoordinates =
    location !== undefined &&
    typeof location.lat === "number" &&
    typeof location.lng === "number";

  if (hasCoordinates && location && (!coordinates || coordinates.length !== 2)) {
    this.geo = {
      type: "Point",
      coordinates: [location.lng, location.lat],
    };
  }
});

// فهرس البحث الجغرافي للجمعيات
userSchema.index({ geo: "2dsphere" });

userSchema.pre("validate", function () {
  this.email = this.email.toLowerCase().trim();
});

// Hook واحد بيتكفل بالباسورد + الـ OTP + بعت الإيميل بنفس الترتيب المضمون
userSchema.pre(
  "save",
  async function (this: HUserDocument & { wasNew: boolean }) {
    this.wasNew = this.isNew;

    if (this.isModified("password")) {
      this.password = await generateHash(this.password);
    }
  },
);

userSchema.index({ role: 1, createdAt: -1 });

export const UserModel: Model<IUser> = model<IUser>("User", userSchema);

export type HUserDocument = HydratedDocument<IUser>;
