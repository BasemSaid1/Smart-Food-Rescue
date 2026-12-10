import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import { RoleEnum } from "../../Utils/enums/user.enum";

// رسالة واحدة في شات الطلب. المتبرع والجمعية بس هما طرفي الشات،
// والرسالة بتخزن طرفي الطلب معاها عشان الاستعلام عن غير المقروء
// والصلاحيات يبقى من غير join على الطلب.
export interface IChatMessage {
  _id: Types.ObjectId;
  requestId: Types.ObjectId;
  donorId: Types.ObjectId;
  charityId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderRole: RoleEnum;
  body: string;
  // وقت ما الطرف التاني قرا الرسالة. فاضي = لسه غير مقروءة
  readAt?: Date;
  createdAt: Date;
  updatedAt?: Date;
}

export const messageSchema = new Schema<IChatMessage>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "FoodRequest",
      required: true,
    },
    donorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    charityId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: {
      type: String,
      enum: Object.values(RoleEnum),
      required: true,
    },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    readAt: Date,
  },
  { timestamps: true },
);

// آخر رسايل الطلب بالترتيب
messageSchema.index({ requestId: 1, createdAt: -1 });
// عدد غير المقروء لمستخدم في طلب
messageSchema.index({ requestId: 1, senderId: 1, readAt: 1 });

export const ChatMessageModel: Model<IChatMessage> = model<IChatMessage>(
  "ChatMessage",
  messageSchema,
);

export type HChatMessageDocument = HydratedDocument<IChatMessage>;
