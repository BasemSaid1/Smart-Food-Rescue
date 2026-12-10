import { HydratedDocument, model, Model, Schema, Types } from "mongoose";

export enum NotificationTypeEnum {
  REQUEST_NEW = "REQUEST_NEW",
  REQUEST_ACCEPTED = "REQUEST_ACCEPTED",
  REQUEST_REJECTED = "REQUEST_REJECTED",
  REQUEST_PICKED_UP = "REQUEST_PICKED_UP",
  REQUEST_DELIVERED = "REQUEST_DELIVERED",
  REQUEST_CANCELLED = "REQUEST_CANCELLED",
  REQUEST_RATED = "REQUEST_RATED",
  PICKUP_SCHEDULED = "PICKUP_SCHEDULED",
  PICKUP_CONFIRMED = "PICKUP_CONFIRMED",
  EMAIL_VERIFIED = "EMAIL_VERIFIED",
}

export interface INotification {
  _id: Types.ObjectId;
  // recivier
  userId: Types.ObjectId;
  senderId: Types.ObjectId;
  type: NotificationTypeEnum;
  title: string;
  body: string;

  donationId?: Types.ObjectId;
  requestId?: Types.ObjectId;
  readAt?: Date;
  createdAt: Date;
  updatedAt?: Date;
}

export const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: Object.values(NotificationTypeEnum),
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    donationId: { type: Schema.Types.ObjectId, ref: "Donation" },
    requestId: { type: Schema.Types.ObjectId, ref: "FoodRequest" },

    readAt: { type: Date },
  },
  { timestamps: true },
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });

notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 30 },
);

export const notificationModel: Model<INotification> = model<INotification>(
  "Notification",
  notificationSchema,
);

export type HNotificationDocument = HydratedDocument<INotification>;
