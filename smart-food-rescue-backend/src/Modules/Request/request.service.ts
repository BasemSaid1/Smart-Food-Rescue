import { Request, Response } from "express";
import { randomInt } from "node:crypto";
import { parsePagination } from "../../Utils/pagination";
import {
  ICreateRequestDTO,
  IPickupRequestDTO,
  IRateRequestDTO,
  IRejectRequestDTO,
  IRequestIdParamsDTO,
} from "./request.dto";
import {
  BadRequestsExceptions,
  ConflictExceptions,
  ForbiddenExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { RequestModel } from "../../DB/Models/request.model";
import { DonationModel } from "../../DB/Models/donation.model";
import {
  DonationStatusEnum,
  RequestStatusEnum,
} from "../../Utils/enums/donation.enum";
import { RoleEnum, VerificationStatusEnum } from "../../Utils/enums/user.enum";
import { evaluateEligibility } from "../../Utils/ai/eligibility";
import { distanceInKm } from "../../Utils/geo/distance";
import { notificationEvents } from "../../Utils/events/notification.events";
import { Types } from "mongoose";

const donationFields =
  "title quantityKg category pickupAddress location expiresAt status images";

const pointOf = (value: unknown): { lat: number; lng: number } | null => {
  if (!value || typeof value !== "object") return null;

  const point = value as { lat?: unknown; lng?: unknown };

  return typeof point.lat === "number" &&
    typeof point.lng === "number" &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng)
    ? { lat: point.lat, lng: point.lng }
    : null;
};

// المسافة بين نقطتين معروفتين، أو null لو واحدة منهم ناقصة
const distanceBetween = (a: unknown, b: unknown): number | null => {
  const from = pointOf(a);
  const to = pointOf(b);

  return from && to ? distanceInKm({ from, to }) : null;
};

// الطلب المفتوح بس هو اللي بياخد openKey، ولما يتقفل بيتشال
const openKeyOf = (donationId: string, charityId: Types.ObjectId): string =>
  `${donationId}:${charityId.toString()}`;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: number }).code === 11000;

// كود استلام 4 أرقام: المتبرع بيقوله للجمعية وقت الاستلام
const newPickupCode = (): string => String(randomInt(1000, 10000));

const assertParticipant = ({
  request,
  userId,
  role,
}: {
  request: { donorId: Types.ObjectId; charityId: Types.ObjectId };
  userId: Types.ObjectId;
  role: RoleEnum;
}): void => {
  if (role === RoleEnum.Admin) return;

  const isOwner = request.donorId.equals(userId);
  const isCharity = request.charityId.equals(userId);

  if (!isOwner && !isCharity)
    throw new ForbiddenExceptions("Not authorized to access this request");
};

class RequestService {
  constructor() {}

  createRequest = async (req: Request, res: Response): Promise<Response> => {
    const { donationId, note }: ICreateRequestDTO = req.body;

    // الجمعية لازم تكون موثقة من الأدمن قبل أي طلب
    if (req.user!.verificationStatus !== VerificationStatusEnum.Approved)
      throw new ForbiddenExceptions(
        "Your charity account is waiting for admin approval",
      );

    const donation = await DonationModel.findOne({
      _id: donationId,
      freezedAt: { $exists: false },
    });

    if (!donation) throw new NotFoundExceptions("Donation Not Found");

    if (donation.createdBy.equals(req.user!._id))
      throw new BadRequestsExceptions("You Cannot Request Your Own Donation");

    if (donation.status !== DonationStatusEnum.Available)
      throw new BadRequestsExceptions("This donation is not available");

    // نفس فلتر الأهلية المستخدم في التوصيات: الصلاحية، وقت الإتاحة، نافذة التخزين،
    // وتصنيف الطعام المقبول. كده الطلب مابيتعداش عن القواعد حتى لو جه من API مباشرة.
    // السعة (capacityKg) عامل ترتيب بس ومش شرط رفض.
    const eligibility = evaluateEligibility({
      donation,
      charity: req.user!,
    });

    if (!eligibility.eligible)
      throw new BadRequestsExceptions(
        `This donation is not eligible: ${eligibility.reasons.join("; ")}`,
      );

    const existing = await RequestModel.findOne({
      donationId,
      charityId: req.user!._id,
      status: {
        $in: [
          RequestStatusEnum.Pending,
          RequestStatusEnum.Accepted,
          RequestStatusEnum.PickedUp,
        ],
      },
    });

    if (existing)
      throw new BadRequestsExceptions("You already have an open request");

    // الفهرس الفريد على openKey هو اللي بيمنع طلبين متزامنين، مش الفحص اللي فوق
    const request = await RequestModel.create({
      donationId,
      charityId: req.user!._id,
      donorId: donation.createdBy,
      status: RequestStatusEnum.Pending,
      openKey: openKeyOf(donationId, req.user!._id),
      ...(note && { note }),
      timeline: [
        {
          status: RequestStatusEnum.Pending,
          at: new Date(),
          by: req.user!._id,
          ...(note && { note }),
        },
      ],
    }).catch((error: unknown) => {
      if (isDuplicateKeyError(error))
        throw new ConflictExceptions(
          "You already have an open request for this donation",
        );
      throw error;
    });

    // لو التبرع اتعدّل أو اتحجز بين قراءته وإنشاء الطلب، بنمسح الطلب. كده
    // الجمعية مابتبعتش طلب على بيانات قديمة، وتعديل التبرع ماينجحش جنب طلب مفتوح
    const after = await DonationModel.findById(donation._id)
      .select("status freezedAt __v")
      .lean();

    if (
      !after ||
      after.__v !== donation.__v ||
      after.status !== DonationStatusEnum.Available ||
      after.freezedAt
    ) {
      await RequestModel.deleteOne({ _id: request._id });
      throw new ConflictExceptions(
        "This donation changed while your request was being sent, please review it and try again",
      );
    }

    notificationEvents.emit("requestNew", {
      to: donation.createdBy,
      sender: req.user!,
      donationId: donation._id,
      requestId: request._id,
      title: donation.title,
    });

    return res.status(201).json({
      status: "success",
      message: "Request Created Successfully",
      data: { request },
    });
  };

  listMyRequests = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    const filter: Record<string, unknown> = {
      charityId: req.user!._id,
      ...(query.status && { status: query.status }),
    };

    const [requests, total] = await Promise.all([
      RequestModel.find(filter)
        .populate("donationId", donationFields)
        .populate(
          "donorId",
          "firstName lastName organizationName address phone",
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      RequestModel.countDocuments(filter),
    ]);

    // الجمعية بتشوف كل طلب بعيد عنها قد إيه عن مكان الاستلام
    const rows = (requests as unknown as Array<Record<string, unknown>>).map(
      (request) => ({
        ...request,
        distanceKm: distanceBetween(
          req.user!.location,
          (request.donationId as { location?: unknown } | null)?.location,
        ),
      }),
    );

    return res.status(200).json({
      status: "success",
      message: "Requests Retrieved Successfully",
      data: { requests: rows, total, page, limit },
    });
  };

  listIncomingRequests = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    const filter: Record<string, unknown> = {
      donorId: req.user!._id,
      ...(query.status && { status: query.status }),
    };

    const [requests, total] = await Promise.all([
      RequestModel.find(filter)
        .select("+pickupCode")
        .populate("donationId", donationFields)
        .populate(
          "charityId",
          "firstName lastName organizationName address phone capacityKg location",
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      RequestModel.countDocuments(filter),
    ]);

    // المتبرع بيشوف الجمعية اللي طلبت بعيدة قد إيه عن مكان الاستلام
    const rows = (requests as unknown as Array<Record<string, unknown>>).map(
      (request) => ({
        ...request,
        distanceKm: distanceBetween(
          (request.donationId as { location?: unknown } | null)?.location,
          (request.charityId as { location?: unknown } | null)?.location,
        ),
      }),
    );

    return res.status(200).json({
      status: "success",
      message: "Requests Retrieved Successfully",
      data: { requests: rows, total, page, limit },
    });
  };

  getRequestById = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };

    const found = await RequestModel.findById(requestId);

    if (!found) throw new NotFoundExceptions("Request Not Found");

    assertParticipant({
      request: found,
      userId: req.user!._id,
      role: req.user!.role,
    });

    const detailQuery = RequestModel.findById(requestId)
      .populate("donationId", donationFields)
      .populate(
        "charityId",
        "firstName lastName organizationName address phone location",
      )
      .populate("donorId", "firstName lastName organizationName address phone");

    // كود الاستلام للمتبرع بس
    if (req.user!.role === RoleEnum.Donor) detailQuery.select("+pickupCode");

    const request = await detailQuery.lean();

    const row = request as unknown as {
      donationId?: { location?: unknown } | null;
      charityId?: { location?: unknown } | null;
    };

    return res.status(200).json({
      status: "success",
      message: "Request Retrieved Successfully",
      data: {
        request,
        distanceKm: distanceBetween(
          row.charityId?.location,
          row.donationId?.location,
        ),
      },
    });
  };

  acceptRequest = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };

    const request = await RequestModel.findById(requestId);
    if (!request) throw new NotFoundExceptions("Request Not Found");

    if (!request.donorId.equals(req.user!._id))
      throw new ForbiddenExceptions("Not authorized to accept this request");

    if (request.status !== RequestStatusEnum.Pending)
      throw new BadRequestsExceptions("Request is not pending");

    const now = new Date();

    // حجز التبرع بشكل ذري: أول طلب بس هو اللي بياخده.
    // مافيش transactions على مونجو محلي standalone، فالشرط بيتحط في نفس
    // أمر التحديث عشان اتنين مايحجزوش نفس التبرع في نفس اللحظة.
    const claimed = await DonationModel.findOneAndUpdate(
      {
        _id: request.donationId,
        status: DonationStatusEnum.Available,
        freezedAt: { $exists: false },
        expiresAt: { $gt: now },
      },
      {
        $set: {
          status: DonationStatusEnum.Reserved,
          acceptedBy: request.charityId,
        },
      },
      { returnDocument: "after" },
    );

    if (!claimed)
      throw new BadRequestsExceptions("Donation is no longer available");

    const pickupCode = newPickupCode();

    const updated = await RequestModel.findOneAndUpdate(
      { _id: requestId, status: RequestStatusEnum.Pending },
      {
        status: RequestStatusEnum.Accepted,
        pickupCode,
        $push: {
          timeline: {
            status: RequestStatusEnum.Accepted,
            at: now,
            by: req.user!._id,
          },
        },
      },
      { returnDocument: "after" },
    );

    // لو الطلب اتغير في نفس اللحظة، بنرجع التبرع متاح تاني
    if (!updated) {
      await DonationModel.updateOne(
        {
          _id: request.donationId,
          status: DonationStatusEnum.Reserved,
          acceptedBy: request.charityId,
        },
        {
          $set: { status: DonationStatusEnum.Available },
          $unset: { acceptedBy: true },
        },
      );

      throw new BadRequestsExceptions("Request is not pending anymore");
    }

    // باقي الطلبات على نفس التبرع بتترفض
    await RequestModel.updateMany(
      {
        donationId: request.donationId,
        _id: { $ne: request._id },
        status: RequestStatusEnum.Pending,
      },
      {
        $set: {
          status: RequestStatusEnum.Rejected,
          rejectionReason: "Another charity was selected",
        },
        $push: {
          timeline: {
            status: RequestStatusEnum.Rejected,
            at: now,
            note: "Another charity was selected",
          },
        },
        $unset: { openKey: 1 },
      },
    );

    notificationEvents.emit("requestAccepted", {
      to: request.charityId,
      sender: req.user!,
      donationId: claimed._id,
      requestId: request._id,
      title: claimed.title,
    });

    // كود الاستلام بيرجع للمتبرع بس (هو اللي بيقوله للجمعية)
    return res.status(200).json({
      status: "success",
      message: "Request Accepted Successfully",
      data: { request: updated, pickupCode },
    });
  };

  rejectRequest = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };
    const { reason } = (req.body ?? {}) as NonNullable<IRejectRequestDTO>;

    const request = await RequestModel.findById(requestId);
    if (!request) throw new NotFoundExceptions("Request Not Found");

    if (!request.donorId.equals(req.user!._id))
      throw new ForbiddenExceptions("Not authorized to reject this request");

    if (request.status !== RequestStatusEnum.Pending)
      throw new BadRequestsExceptions("Request is not pending");

    // شرط الحالة جوه أمر التحديث: لو اتغيرت في نفس اللحظة مفيش كتابة
    const updated = await RequestModel.findOneAndUpdate(
      { _id: requestId, status: RequestStatusEnum.Pending },
      {
        status: RequestStatusEnum.Rejected,
        ...(reason && { rejectionReason: reason }),
        $push: {
          timeline: {
            status: RequestStatusEnum.Rejected,
            at: new Date(),
            by: req.user!._id,
            ...(reason && { note: reason }),
          },
        },
        $unset: { openKey: 1 },
      },
      { returnDocument: "after" },
    );

    if (!updated)
      throw new BadRequestsExceptions("Request is not pending anymore");

    const donation = await DonationModel.findById(request.donationId);

    if (donation) {
      notificationEvents.emit("requestRejected", {
        to: request.charityId,
        sender: req.user!,
        donationId: donation._id,
        requestId: request._id,
        title: donation.title,
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Request Rejected Successfully",
      data: { request: updated },
    });
  };

  pickupRequest = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };
    const { code }: IPickupRequestDTO = req.body as IPickupRequestDTO;

    // الكود مخفي بـ select: false، فبنطلبه صريح هنا
    const request = await RequestModel.findById(requestId).select("+pickupCode");
    if (!request) throw new NotFoundExceptions("Request Not Found");

    if (!request.charityId.equals(req.user!._id))
      throw new ForbiddenExceptions("Not authorized to update this request");

    if (request.status !== RequestStatusEnum.Accepted)
      throw new BadRequestsExceptions("Request must be accepted first");

    if (!request.pickupCode)
      throw new BadRequestsExceptions(
        "This request has no pickup code yet, ask the donor to accept it again",
      );

    if (request.pickupCode !== code)
      throw new BadRequestsExceptions(
        "Wrong pickup code, ask the donor for the 4-digit code",
      );

    const updated = await RequestModel.findOneAndUpdate(
      { _id: requestId, status: RequestStatusEnum.Accepted },
      {
        status: RequestStatusEnum.PickedUp,
        pickupConfirmedAt: new Date(),
        $push: {
          timeline: {
            status: RequestStatusEnum.PickedUp,
            at: new Date(),
            by: req.user!._id,
          },
        },
      },
      { returnDocument: "after" },
    );

    if (!updated)
      throw new BadRequestsExceptions("Request must be accepted first");

    const donation = await DonationModel.findById(request.donationId);

    if (donation) {
      notificationEvents.emit("requestPickedUp", {
        to: request.donorId,
        sender: req.user!,
        donationId: donation._id,
        requestId: request._id,
        title: donation.title,
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Request Marked As Picked Up",
      data: { request: updated },
    });
  };

  deliverRequest = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };

    const request = await RequestModel.findById(requestId);
    if (!request) throw new NotFoundExceptions("Request Not Found");

    if (!request.charityId.equals(req.user!._id))
      throw new ForbiddenExceptions("Not authorized to update this request");

    if (request.status !== RequestStatusEnum.PickedUp)
      throw new BadRequestsExceptions("Request must be picked up first");

    const now = new Date();

    // مافيش transactions على مونجو standalone، فبنقفل التبرع الأول (بشرط إنه
    // محجوز للجمعية دي)، وبعدين نحدّث الطلب. لو التاني فشل بنرجّع التبرع زي
    // ما كان. ولو الرجوع نفسه فشل، مهمة reconcile بتصلّح الحالة.
    const donation = await DonationModel.findOneAndUpdate(
      {
        _id: request.donationId,
        status: DonationStatusEnum.Reserved,
        acceptedBy: request.charityId,
      },
      {
        $set: {
          status: DonationStatusEnum.Completed,
          completedAt: now,
        },
      },
      { returnDocument: "after" },
    );

    if (!donation)
      throw new BadRequestsExceptions(
        "This donation is not reserved for your charity anymore",
      );

    const reopenDonation = async (): Promise<void> => {
      try {
        await DonationModel.updateOne(
          {
            _id: request.donationId,
            status: DonationStatusEnum.Completed,
            acceptedBy: request.charityId,
            completedAt: now,
          },
          {
            $set: { status: DonationStatusEnum.Reserved },
            $unset: { completedAt: true },
          },
        );
      } catch (error) {
        console.error(
          `deliver: could not reopen donation ${request.donationId.toString()}, reconcile will fix it`,
          error,
        );
      }
    };

    let updated: Awaited<ReturnType<typeof RequestModel.findOneAndUpdate>>;

    try {
      updated = await RequestModel.findOneAndUpdate(
        { _id: requestId, status: RequestStatusEnum.PickedUp },
        {
          status: RequestStatusEnum.Delivered,
          $push: {
            timeline: {
              status: RequestStatusEnum.Delivered,
              at: now,
              by: req.user!._id,
            },
          },
          $unset: { openKey: 1 },
        },
        { returnDocument: "after" },
      );
    } catch (error) {
      await reopenDonation();
      throw error;
    }

    if (!updated) {
      await reopenDonation();
      throw new BadRequestsExceptions("Request must be picked up first");
    }

    notificationEvents.emit("requestDelivered", {
      to: request.donorId,
      sender: req.user!,
      donationId: donation._id,
      requestId: request._id,
      title: donation.title,
    });

    return res.status(200).json({
      status: "success",
      message: "Request Delivered Successfully",
      data: { request: updated },
    });
  };

  cancelRequest = async (req: Request, res: Response): Promise<Response> => {    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };

    const request = await RequestModel.findById(requestId);
    if (!request) throw new NotFoundExceptions("Request Not Found");

    const isCharity = request.charityId.equals(req.user!._id);
    const isDonor = request.donorId.equals(req.user!._id);

    if (!isCharity && !isDonor)
      throw new ForbiddenExceptions("Not authorized to cancel this request");

    if (
      request.status !== RequestStatusEnum.Pending &&
      request.status !== RequestStatusEnum.Accepted
    )
      throw new BadRequestsExceptions("This request cannot be cancelled");

    const updated = await RequestModel.findOneAndUpdate(
      {
        _id: requestId,
        status: {
          $in: [RequestStatusEnum.Pending, RequestStatusEnum.Accepted],
        },
      },
      {
        status: RequestStatusEnum.Cancelled,
        $push: {
          timeline: {
            status: RequestStatusEnum.Cancelled,
            at: new Date(),
            by: req.user!._id,
          },
        },
        $unset: { openKey: 1 },
      },
      { returnDocument: "after" },
    );

    if (!updated)
      throw new BadRequestsExceptions(
        "This request cannot be cancelled anymore",
      );

    // لو التبرع كان محجوز للجمعية دي يرجع متاح تاني. لو الخطوة دي فشلت الطلب
    // يفضل ملغي، ومهمة reconcile بترجّع التبرع المتاح بعد دقيقتين
    try {
      await DonationModel.updateOne(
        {
          _id: request.donationId,
          status: DonationStatusEnum.Reserved,
          acceptedBy: request.charityId,
        },
        {
          $set: { status: DonationStatusEnum.Available },
          $unset: { acceptedBy: true },
        },
      );
    } catch (error) {
      console.error(
        `cancel: could not release donation ${request.donationId.toString()}, reconcile will fix it`,
        error,
      );
    }

    const donation = await DonationModel.findById(request.donationId);

    if (donation) {
      notificationEvents.emit("requestCancelled", {
        to: isCharity ? request.donorId : request.charityId,
        sender: req.user!,
        donationId: donation._id,
        requestId: request._id,
        title: donation.title,
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Request Cancelled Successfully",
      data: { request: updated },
    });
  };

  // تقييم المتبرع للجمعية بعد التسليم (نجوم 1-5)
  rateRequest = async (req: Request, res: Response): Promise<Response> => {
    const { requestId }: IRequestIdParamsDTO = req.params as {
      requestId: string;
    };
    const { stars, comment }: IRateRequestDTO = req.body as IRateRequestDTO;

    const request = await RequestModel.findById(requestId);
    if (!request) throw new NotFoundExceptions("Request Not Found");

    if (!request.donorId.equals(req.user!._id))
      throw new ForbiddenExceptions("Only the donor can rate this request");

    if (request.status !== RequestStatusEnum.Delivered)
      throw new BadRequestsExceptions(
        "You can rate the charity after the food is delivered",
      );

    if (request.rating)
      throw new BadRequestsExceptions("This request is already rated");

    const updated = await RequestModel.findOneAndUpdate(
      {
        _id: requestId,
        status: RequestStatusEnum.Delivered,
        rating: { $exists: false },
      },
      {
        $set: {
          rating: {
            stars,
            ...(comment && { comment }),
            by: req.user!._id,
            at: new Date(),
          },
        },
      },
      { returnDocument: "after" },
    );

    if (!updated)
      throw new BadRequestsExceptions("This request is already rated");

    const donation = await DonationModel.findById(request.donationId);

    if (donation) {
      notificationEvents.emit("requestRated", {
        to: request.charityId,
        sender: req.user!,
        donationId: donation._id,
        requestId: request._id,
        title: donation.title,
        stars,
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Thanks for rating",
      data: { request: updated },
    });
  };
}
export default new RequestService();
