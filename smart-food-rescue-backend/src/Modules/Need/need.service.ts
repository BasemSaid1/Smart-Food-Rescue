import { Request, Response } from "express";
import { CharityNeedModel } from "../../DB/Models/charity-need.model";
import { ISaveNeedDTO } from "./need.dto";
import {
  AuditActionEnum,
  AuditEntityEnum,
} from "../../DB/Models/audit-log.model";
import { writeAudit } from "../../Utils/audit/audit";

const emptyNeed = {
  foodTypes: [],
  areas: [],
  targetKgPerWeek: null,
  dailyCapacityKg: null,
  notes: "",
  isActive: true,
};

class NeedService {
  constructor() {}

  // بروفايل الاحتياج بتاع الجمعية الحالية، أو بروفايل فاضي لو لسه مامتلاش
  getMyNeed = async (req: Request, res: Response): Promise<Response> => {
    const need = await CharityNeedModel.findOne({
      charityId: req.user!._id,
    }).lean();

    return res.status(200).json({
      status: "success",
      message: "Need Profile Retrieved Successfully",
      data: { need: need ?? { ...emptyNeed, charityId: req.user!._id } },
    });
  };

  // حفظ أو تعديل البروفايل. المطابقة الذكية بتقراه في نفس اللحظة.
  saveMyNeed = async (req: Request, res: Response): Promise<Response> => {
    const body: ISaveNeedDTO = req.body;

    const need = await CharityNeedModel.findOneAndUpdate(
      { charityId: req.user!._id },
      {
        $set: {
          ...(body.foodTypes && { foodTypes: body.foodTypes }),
          ...(body.targetKgPerWeek !== undefined && {
            targetKgPerWeek: body.targetKgPerWeek,
          }),
          ...(body.areas && { areas: body.areas }),
          ...(body.dailyCapacityKg !== undefined && {
            dailyCapacityKg: body.dailyCapacityKg,
          }),
          ...(body.notes !== undefined && { notes: body.notes }),
          ...(body.isActive !== undefined && { isActive: body.isActive }),
        },
        $setOnInsert: { charityId: req.user!._id },
      },
      { returnDocument: "after", upsert: true, runValidators: true },
    ).lean();

    await writeAudit({
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: AuditActionEnum.NEED_UPDATED,
      entityType: AuditEntityEnum.CharityNeed,
      entityId: need!._id,
      meta: {
        foodTypes: need?.foodTypes ?? [],
        targetKgPerWeek: need?.targetKgPerWeek ?? null,
        areas: need?.areas ?? [],
      },
    });

    return res.status(200).json({
      status: "success",
      message: "Need Profile Saved Successfully",
      data: { need },
    });
  };
}

export default new NeedService();
