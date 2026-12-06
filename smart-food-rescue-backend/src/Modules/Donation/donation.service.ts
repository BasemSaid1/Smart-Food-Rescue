import { Request, Response } from "express";
import {
  ICreateDonationDTO,
  IDonationIdParamsDTO,
  IUpdateDonationDTO,
} from "./donation.dto";
import {
  BadRequestsExceptions,
  ForbiddenExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { DonationModel } from "../../DB/Models/donation.model";
import { RequestModel } from "../../DB/Models/request.model";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
  RequestStatusEnum,
} from "../../Utils/enums/donation.enum";
import { distanceInKm } from "../../Utils/geo/distance";

const creatorFields = "firstName lastName organizationName address phone role";

// التبرعات اللي فات معادها تتقفل تلقائيًا
const expireOldDonations = async (): Promise<void> => {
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
      quantityKg,
      pickupAddress,
      lat,
      lng,
      availableFrom,
      expiresAt,
    }: ICreateDonationDTO = req.body;

    const files = req.files as Express.Multer.File[] | undefined;

    const donation = await DonationModel.create({
      title,
      ...(description && { description }),
      category: category as FoodCategoryEnum,
      quantityKg,
      pickupAddress,
      location: { lat, lng },
      availableFrom,
      expiresAt,
      ...(files?.length && { images: files.map((file) => file.finalPath) }),
      createdBy: req.user!._id,
    });

    return res.status(201).json({
      status: "success",
      message: "Donation Created Successfully",
      data: { donation },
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

    return res.status(200).json({
      status: "success",
      message: "Donation Retrieved Successfully",
      data: { donation },
    });
  };

  listDonations = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;

    await expireOldDonations();

    const filter: Record<string, unknown> = {
      freezedAt: { $exists: false },
      status: query.status ?? DonationStatusEnum.Available,
      ...(query.category && { category: query.category }),
      ...(query.q && {
        $or: [
          { title: { $regex: query.q, $options: "i" } },
          { description: { $regex: query.q, $options: "i" } },
          { pickupAddress: { $regex: query.q, $options: "i" } },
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
    const hasLocation = Boolean(query.lat && query.lng);

    const donations = await DonationModel.find(filter)
      .populate("createdBy", creatorFields)
      .sort({ createdAt: -1 })
      .limit(hasLocation ? 300 : limit)
      .skip(hasLocation ? 0 : (page - 1) * limit)
      .lean();

    const total = await DonationModel.countDocuments(filter);

    if (!hasLocation) {
      return res.status(200).json({
        status: "success",
        message: "Donations Retrieved Successfully",
        data: { donations, total, page, limit },
      });
    }

    const withDistance = donations
      .map((donation) => ({
        ...donation,
        distanceKm: distanceInKm({
          from: { lat, lng },
          to: donation.location,
        }),
      }))
      .filter((donation) =>
        Number.isFinite(radiusKm) && radiusKm > 0
          ? donation.distanceKm <= radiusKm
          : true,
      )
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return res.status(200).json({
      status: "success",
      message: "Donations Retrieved Successfully",
      data: {
        donations: withDistance.slice((page - 1) * limit, page * limit),
        total: withDistance.length,
        page,
        limit,
      },
    });
  };

  myDonations = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;

    await expireOldDonations();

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

    const { lat, lng, ...rest } = body;

    const updated = await DonationModel.findByIdAndUpdate(
      donationId,
      {
        ...rest,
        ...(lat !== undefined && lng !== undefined && { location: { lat, lng } }),
        $inc: { __v: 1 },
      },
      { new: true, runValidators: true },
    );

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
        $in: [RequestStatusEnum.Accepted, RequestStatusEnum.PickedUp],
      },
    });

    if (activeRequest)
      throw new BadRequestsExceptions(
        "Cannot delete a donation with an active request",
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
}
export default new DonationService();
