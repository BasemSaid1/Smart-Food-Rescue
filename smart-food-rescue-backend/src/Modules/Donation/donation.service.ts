import { Request, Response } from "express";
import { parsePagination } from "../../Utils/pagination";
import {
  ICancelDonationDTO,
  ICreateDonationDTO,
  IDonationIdParamsDTO,
  IUpdateDonationDTO,
} from "./donation.dto";
import {
  BadRequestsExceptions,
  ConflictExceptions,
  ForbiddenExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { DonationModel } from "../../DB/Models/donation.model";
import { RequestModel } from "../../DB/Models/request.model";
import {
  CategorySourceEnum,
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
  StorageTypeEnum,
} from "../../Utils/enums/donation.enum";
import { RoleEnum } from "../../Utils/enums/user.enum";
import { distanceInKm } from "../../Utils/geo/distance";
import {
  evaluateEligibility,
  IEligibilityDonation,
} from "../../Utils/ai/eligibility";
import {
  hoursBetween,
  SAFE_WINDOW_HOURS,
  SAFETY_LIMIT_NOTE,
} from "../../Utils/constants/safety";
import { escapeRegex } from "../../Utils/security/escape-regex";
import { validateDonationDates } from "../../Utils/donation-dates";
import {
  AuditActionEnum,
  AuditEntityEnum,
} from "../../DB/Models/audit-log.model";
import { writeAudit } from "../../Utils/audit/audit";

// بيانات المتبرع اللي بتظهر لأي مستخدم مسجل مع التبرع: الاسم والجهة والدور
// بس. التليفون والعنوان مش محتاجين لحد في القايمة أو التفاصيل، وكانوا
// بيتعرضوا لأي حساب مسجل مع كل تبرع. الجمعية بتاخد بيانات التواصل من الطلب
// نفسه بعد ما تبعت طلب استلام.
const creatorFields = "firstName lastName organizationName role";

// التبرعات اللي فات معادها تتقفل تلقائيًا
export const expireOldDonations = async (): Promise<void> => {
  await DonationModel.updateMany(
    {
      status: DonationStatusEnum.Available,
      expiresAt: { $lt: new Date() },
    },
    { $set: { status: DonationStatusEnum.Expired } },
  );
};

class DonationService {
  constructor() {}

  createDonation = async (req: Request, res: Response): Promise<Response> => {
    const {
      title,
      description,
      category,
      categorySource,
      tags,
      quantityKg,
      pickupAddress,
      lat,
      lng,
      preparedAt,
      storageType,
      availableFrom,
      expiresAt,
    }: ICreateDonationDTO = req.body;

    const files = req.files as Express.Multer.File[] | undefined;

    const donation = await DonationModel.create({
      title,
      ...(description && { description }),
      category: category as FoodCategoryEnum,
      categorySource:
        (categorySource as CategorySourceEnum | undefined) ??
        CategorySourceEnum.Donor,
      ...(tags?.length && { tags }),
      quantityKg,
      pickupAddress,
      location: { lat, lng },
      geo: { type: "Point", coordinates: [Number(lng), Number(lat)] },
      preparedAt,
      storageType: storageType as StorageTypeEnum,
      availableFrom,
      expiresAt,
      ...(files?.length && { images: files.map((file) => file.finalPath) }),
      createdBy: req.user!._id,
    });

    // نقرأ التواريخ من المستند بعد ما Mongoose يحولها Date، لأن القيم
    // الجاية من req.body بتكون نصوص
    const windowHours = hoursBetween(donation.preparedAt, donation.expiresAt);
    const safeHours = SAFE_WINDOW_HOURS[donation.storageType];

    return res.status(201).json({
      status: "success",
      message: "Donation Created Successfully",
      data: {
        donation,
        // تقدير تعليمي، مش شهادة سلامة
        safety: {
          windowHours,
          safeHours,
          withinEstimate: windowHours <= safeHours,
          note: SAFETY_LIMIT_NOTE,
        },
      },
    });
  };

  getDonationById = async (req: Request, res: Response): Promise<Response> => {
    const { donationId }: IDonationIdParamsDTO = req.params as {
      donationId: string;
    };

    const donation = await DonationModel.findOne({
      _id: donationId,
      freezedAt: { $exists: false },
    })
      .populate("createdBy", creatorFields)
      .populate("acceptedBy", "firstName lastName organizationName")
      .lean();

    if (!donation) throw new NotFoundExceptions("Donation Not Found");

    const viewer = req.user!;

    const eligibility =
      viewer.role === RoleEnum.Charity
        ? evaluateEligibility({ donation, charity: viewer })
        : null;

    // الجمعية بتشوف التبرع ده بعيد عنها قد إيه، عشان تقرر تقدر تستلمه ولا لأ
    const donationLocation = (
      donation as unknown as { location?: { lat: number; lng: number } }
    ).location;

    const distanceKm =
      viewer.role === RoleEnum.Charity &&
      viewer.location &&
      donationLocation &&
      Number.isFinite(donationLocation.lat) &&
      Number.isFinite(donationLocation.lng)
        ? distanceInKm({ from: viewer.location, to: donationLocation })
        : null;

    return res.status(200).json({
      status: "success",
      message: "Donation Retrieved Successfully",
      data: { donation, eligibility, distanceKm, safetyNote: SAFETY_LIMIT_NOTE },
    });
  };

  listDonations = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    // قفل التبرعات المنتهية مسؤولية مهمة الصيانة بس (كل 5 دقايق)،
    // مش كل قراءة للقايمة: ده كان بيكتب في الداتابيز مع كل طلب
    const filter: Record<string, unknown> = {
      freezedAt: { $exists: false },
      status: query.status ?? DonationStatusEnum.Available,
      ...(query.category && { category: query.category }),
      ...(query.storageType && { storageType: query.storageType }),
      ...(query.q && {
        $or: [
          { title: { $regex: escapeRegex(query.q), $options: "i" } },
          { description: { $regex: escapeRegex(query.q), $options: "i" } },
          { pickupAddress: { $regex: escapeRegex(query.q), $options: "i" } },
        ],
      }),
      ...((query.minQuantity || query.maxQuantity) && {
        quantityKg: {
          ...(query.minQuantity && { $gte: Number(query.minQuantity) }),
          ...(query.maxQuantity && { $lte: Number(query.maxQuantity) }),
        },
      }),
    };

    const lat = Number(query.lat);
    const lng = Number(query.lng);
    const radiusKm = Number(query.radiusKm);
    // إصلاح: 0 إحداثي صحيح، لازم نتأكد من وجود القيمة مش من كونها truthy
    const hasLocation =
      query.lat !== undefined &&
      query.lng !== undefined &&
      Number.isFinite(lat) &&
      Number.isFinite(lng);

    const withEligibility = <T extends IEligibilityDonation>(rows: T[]) =>
      req.user!.role === RoleEnum.Charity
        ? rows.map((donation) => ({
            ...donation,
            eligibility: evaluateEligibility({
              donation,
              charity: req.user!,
            }),
          }))
        : rows;

    if (!hasLocation) {
      const [donations, total] = await Promise.all([
        DonationModel.find(filter)
          .populate("createdBy", creatorFields)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        DonationModel.countDocuments(filter),
      ]);

      return res.status(200).json({
        status: "success",
        message: "Donations Retrieved Successfully",
        data: {
          donations: withEligibility(donations),
          total,
          page,
          limit,
          safetyNote: SAFETY_LIMIT_NOTE,
        },
      });
    }

    // الترتيب بالمسافة والفلتر بنصف القطر والترقيم كلها في مونجو ($geoNear +
    // $facet)، فالإجمالي صحيح مهما كان عدد التبرعات
    const [result] = await DonationModel.aggregate<{
      rows: Array<Record<string, unknown>>;
      total: Array<{ count: number }>;
    }>([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [lng, lat] },
          distanceField: "geoDistanceMeters",
          spherical: true,
          query: filter,
          ...(Number.isFinite(radiusKm) &&
            radiusKm > 0 && { maxDistance: radiusKm * 1000 }),
        },
      },
      {
        $addFields: { distanceKm: { $divide: ["$geoDistanceMeters", 1000] } },
      },
      {
        $facet: {
          rows: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const rows = await DonationModel.populate(result?.rows ?? [], {
      path: "createdBy",
      select: creatorFields,
    });

    return res.status(200).json({
      status: "success",
      message: "Donations Retrieved Successfully",
      data: {
        donations: withEligibility(rows as unknown as IEligibilityDonation[]),
        total: result?.total[0]?.count ?? 0,
        page,
        limit,
        safetyNote: SAFETY_LIMIT_NOTE,
      },
    });
  };

  myDonations = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    // نفس السبب: الانتهاء بيتحسب في مهمة الصيانة مش في كل قراءة
    const filter: Record<string, unknown> = {
      createdBy: req.user!._id,
      freezedAt: { $exists: false },
      ...(query.status && { status: query.status }),
    };

    const [donations, total] = await Promise.all([
      DonationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      DonationModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: "success",
      message: "Donations Retrieved Successfully",
      data: { donations, total, page, limit },
    });
  };

  updateDonation = async (req: Request, res: Response): Promise<Response> => {
    const { donationId }: IDonationIdParamsDTO = req.params as {
      donationId: string;
    };
    const body: IUpdateDonationDTO = req.body;

    const donation = await DonationModel.findOne({
      _id: donationId,
      createdBy: req.user!._id,
      freezedAt: { $exists: false },
    });

    if (!donation)
      throw new ForbiddenExceptions(
        "Donation Not Found OR You Are Not Authorized To Update It",
      );

    if (donation.status !== DonationStatusEnum.Available)
      throw new BadRequestsExceptions(
        "Only available donations can be updated",
      );

    // تعديل حاجة بتأثر على المطابقة ممنوع طول ما فيه طلب مفتوح على التبرع،
    // عشان الجمعية تكون قررت على أساس بيانات ثابتة
    const MATERIAL_FIELDS = new Set([
      "category",
      "quantityKg",
      "preparedAt",
      "storageType",
      "availableFrom",
      "expiresAt",
      "lat",
      "lng",
    ]);

    const touchesMaterial = Object.keys(body).some((field) =>
      MATERIAL_FIELDS.has(field),
    );

    const countOpenRequests = (): Promise<number> =>
      RequestModel.countDocuments({
        donationId: donation._id,
        status: {
          $in: [
            RequestStatusEnum.Pending,
            RequestStatusEnum.Accepted,
            RequestStatusEnum.PickedUp,
          ],
        },
      });

    if (touchesMaterial && (await countOpenRequests()) > 0)
      throw new BadRequestsExceptions(
        "This donation has open requests. Reject or cancel them before changing the quantity, category, dates, storage type or location",
      );

    // التواريخ بتتدمج مع الموجودة وبعدين بنتأكد من الترتيب، عشان تعديل تاريخ
    // واحد بس مايكسرش الباقي
    if (body.preparedAt || body.availableFrom || body.expiresAt) {
      const dateError = validateDonationDates({
        current: {
          preparedAt: donation.preparedAt,
          availableFrom: donation.availableFrom,
          expiresAt: donation.expiresAt,
        },
        changes: {
          ...(body.preparedAt && { preparedAt: body.preparedAt }),
          ...(body.availableFrom && { availableFrom: body.availableFrom }),
          ...(body.expiresAt && { expiresAt: body.expiresAt }),
        },
      });

      if (dateError) throw new BadRequestsExceptions(dateError);
    }

    const { lat, lng, ...rest } = body;

    // التعديل مشروط بنفس نسخة التبرع اللي قريناها (__v)، فلو حد غيّره في نفس
    // اللحظة مانكتبش فوقه
    const previous = donation.toObject();

    const updated = await DonationModel.findOneAndUpdate(
      {
        _id: donationId,
        __v: donation.__v,
        status: DonationStatusEnum.Available,
        freezedAt: { $exists: false },
      },
      {
        ...rest,
        ...(lat !== undefined &&
          lng !== undefined && {
            location: { lat, lng },
            geo: { type: "Point", coordinates: [lng, lat] },
          }),
        $inc: { __v: 1 },
      },
      { returnDocument: "after", runValidators: true },
    );

    if (!updated)
      throw new ConflictExceptions(
        "This donation was changed or is no longer available, reload it and try again",
      );

    // جمعية ممكن تكون بعتت طلب بين الفحص والتعديل: لو حصل، بنرجّع القيم القديمة
    // للحقول المؤثرة على المطابقة عشان الجمعية ماتقرّرش على بيانات اتغيرت
    if (touchesMaterial && (await countOpenRequests()) > 0) {
      await DonationModel.updateOne(
        { _id: donationId },
        {
          $set: {
            category: previous.category,
            quantityKg: previous.quantityKg,
            preparedAt: previous.preparedAt,
            storageType: previous.storageType,
            availableFrom: previous.availableFrom,
            expiresAt: previous.expiresAt,
            location: previous.location,
            ...(previous.geo && { geo: previous.geo }),
          },
          $inc: { __v: 1 },
        },
      );

      throw new ConflictExceptions(
        "A request arrived while you were editing, the change was not applied",
      );
    }

    return res.status(200).json({
      status: "success",
      message: "Donation Updated Successfully",
      data: { updated },
    });
  };

  deleteDonation = async (req: Request, res: Response): Promise<Response> => {
    const { donationId }: IDonationIdParamsDTO = req.params as {
      donationId: string;
    };

    const donation = await DonationModel.findOne({
      _id: donationId,
      createdBy: req.user!._id,
      freezedAt: { $exists: false },
    });

    if (!donation)
      throw new ForbiddenExceptions(
        "Donation Not Found OR You Are Not Authorized To Delete It",
      );

    const activeRequest = await RequestModel.findOne({
      donationId,
      status: {
        $in: [
          RequestStatusEnum.Pending,
          RequestStatusEnum.Accepted,
          RequestStatusEnum.PickedUp,
        ],
      },
    });

    if (activeRequest)
      throw new BadRequestsExceptions(
        "Cannot delete a donation with an open request",
      );

    await DonationModel.updateOne(
      { _id: donationId },
      {
        $set: {
          freezedAt: new Date(),
          status: DonationStatusEnum.Cancelled,
        },
      },
    );

    return res.status(200).json({
      status: "success",
      message: "Donation Deleted Successfully",
    });
  };

  // إلغاء التبرع مع سبب: بيتسجل في سجل الإدارة والتبرع بيفضل ظاهر للمتبرع
  cancelDonation = async (req: Request, res: Response): Promise<Response> => {
    const { donationId }: IDonationIdParamsDTO = req.params as {
      donationId: string;
    };
    const { reason }: ICancelDonationDTO = req.body;

    const donation = await DonationModel.findOne({
      _id: donationId,
      createdBy: req.user!._id,
      freezedAt: { $exists: false },
    });

    if (!donation)
      throw new ForbiddenExceptions(
        "Donation Not Found OR You Are Not Authorized To Delete It",
      );

    if (donation.status !== DonationStatusEnum.Available)
      throw new BadRequestsExceptions(
        "Only available donations can be cancelled",
      );

    const openRequest = await RequestModel.exists({
      donationId,
      status: {
        $in: [
          RequestStatusEnum.Pending,
          RequestStatusEnum.Accepted,
          RequestStatusEnum.PickedUp,
        ],
      },
    });

    if (openRequest)
      throw new BadRequestsExceptions(
        "This donation already has an open request, cancel it first",
      );

    const now = new Date();

    const updated = await DonationModel.findOneAndUpdate(
      {
        _id: donationId,
        status: DonationStatusEnum.Available,
        freezedAt: { $exists: false },
      },
      {
        $set: {
          status: DonationStatusEnum.Cancelled,
          cancelledAt: now,
          cancellationReason: reason,
        },
      },
      { returnDocument: "after" },
    );

    if (!updated)
      throw new ConflictExceptions(
        "This donation was changed or is no longer available, reload it and try again",
      );

    await writeAudit({
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: AuditActionEnum.DONATION_CANCELLED,
      entityType: AuditEntityEnum.Donation,
      entityId: donation._id,
      meta: { reason, title: donation.title },
    });

    return res.status(200).json({
      status: "success",
      message: "Donation Cancelled Successfully",
      data: { donation: updated },
    });
  };
}
export default new DonationService();
