import { HydratedDocument, model, Model, Schema, Types } from "mongoose";
import { RoleEnum } from "../../Utils/enums/user.enum";

// كل عملية مهمة بتتسجل هنا: مين عملها، على إيه، وإمتى.
// الأدمن بيقراها من /admin/audit، ومابتتغيرش ولا بتتمسح.
export enum AuditActionEnum {
  CHARITY_APPROVED = "CHARITY_APPROVED",
  CHARITY_REJECTED = "CHARITY_REJECTED",
  USER_BLOCKED = "USER_BLOCKED",
  USER_UNBLOCKED = "USER_UNBLOCKED",
  PASSWORD_RESET_ISSUED = "PASSWORD_RESET_ISSUED",
  DONATION_CANCELLED = "DONATION_CANCELLED",
  REQUEST_ACCEPTED = "REQUEST_ACCEPTED",
  REQUEST_CANCELLED = "REQUEST_CANCELLED",
  REQUEST_DELIVERED = "REQUEST_DELIVERED",
  PICKUP_SCHEDULED = "PICKUP_SCHEDULED",
  PICKUP_CONFIRMED = "PICKUP_CONFIRMED",
  PROOF_UPLOADED = "PROOF_UPLOADED",
  NEED_UPDATED = "NEED_UPDATED",
}

export enum AuditEntityEnum {
  User = "User",
  Donation = "Donation",
  Request = "Request",
  CharityNeed = "CharityNeed",
}

export interface IAuditLog {
  _id: Types.ObjectId;
  actorId: Types.ObjectId;
  actorRole: RoleEnum;
  action: AuditActionEnum;
  entityType: AuditEntityEnum;
  entityId: Types.ObjectId;
  // تفاصيل إضافية حرة: السبب، الحالة القديمة والجديدة، إلخ
  meta?: Record<string, unknown>;
  createdAt: Date;
}

export const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorRole: {
      type: String,
      enum: Object.values(RoleEnum),
      required: true,
    },
    action: {
      type: String,
      enum: Object.values(AuditActionEnum),
      required: true,
    },
    entityType: {
      type: String,
      enum: Object.values(AuditEntityEnum),
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

export const AuditLogModel: Model<IAuditLog> = model<IAuditLog>(
  "AuditLog",
  auditLogSchema,
);

export type HAuditLogDocument = HydratedDocument<IAuditLog>;
