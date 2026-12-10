import { Types } from "mongoose";
import {
  AuditActionEnum,
  AuditEntityEnum,
  AuditLogModel,
} from "../../DB/Models/audit-log.model";
import { RoleEnum } from "../enums/user.enum";

// تسجيل عملية في سجل الإدارة. مابيرميش خطأ أبدًا: العملية الأصلية أهم من السجل،
// ولو الكتابة فشلت بنسجلها في الكونسول بس.
export const writeAudit = async ({
  actorId,
  actorRole,
  action,
  entityType,
  entityId,
  meta,
}: {
  actorId: Types.ObjectId;
  actorRole: RoleEnum;
  action: AuditActionEnum;
  entityType: AuditEntityEnum;
  entityId: Types.ObjectId;
  meta?: Record<string, unknown>;
}): Promise<void> => {
  try {
    await AuditLogModel.create({
      actorId,
      actorRole,
      action,
      entityType,
      entityId,
      ...(meta && { meta }),
    });
  } catch (error) {
    console.error(`audit: could not write ${action} for ${entityType}`, error);
  }
};
