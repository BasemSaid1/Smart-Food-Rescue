import { HydratedDocument, model, Model, Schema, Types } from "mongoose";

// جلسة واحدة لكل تسجيل دخول. الـ refresh token نفسه مابيتخزنش، بنخزن الهاش
// بتاعه بس، وكل تحديث بيدوّر الهاش (rotation). لو حد قدّم توكن قديم، الجلسة
// بتتقفل كلها.
export interface ISession {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  refreshTokenHash: string;
  userAgent?: string;
  ip?: string;
  expiresAt: Date;
  revokedAt?: Date;
  lastUsedAt?: Date;
  createdAt: Date;
  updatedAt?: Date;
}

export const sessionSchema = new Schema<ISession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refreshTokenHash: { type: String, required: true },
    userAgent: { type: String },
    ip: { type: String },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    lastUsedAt: { type: Date },
  },
  { timestamps: true },
);

// مونجو بيمسح الجلسات المنتهية لوحده
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SessionModel: Model<ISession> = model<ISession>(
  "Session",
  sessionSchema,
);

export type HSessionDocument = HydratedDocument<ISession>;
