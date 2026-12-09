import { Request, Response } from "express";
import { parsePagination } from "../../Utils/pagination";
import { IUserIdParamsDTO, IVerifyCharityDTO } from "./admin.dto";
import { NotFoundExceptions } from "../../Utils/response/error.response";
import { UserModel } from "../../DB/Models/user.model";
import {
  newResetToken,
  revokeAllSessionsForUser,
} from "../../Utils/security/session";
import { DonationModel } from "../../DB/Models/donation.model";
import { RequestModel } from "../../DB/Models/request.model";
import { RoleEnum, VerificationStatusEnum } from "../../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  RequestStatusEnum,
} from "../../Utils/enums/donation.enum";
import { toMeals } from "../../Utils/constants/impact";
import { escapeRegex } from "../../Utils/security/escape-regex";

const percentage = (part: number, total: number): number =>
  total === 0 ? 0 : Math.round((part / total) * 100);

class AdminService {
  constructor() {}

  getStats = async (req: Request, res: Response): Promise<Response> => {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      totalDonations,
      activeDonations,
      completedDonations,
      kgAgg,
      totalDonors,
      totalCharities,
      totalRequests,
      pendingRequests,
      deliveredRequests,
      monthlyAgg,
      pendingCharities,
    ] = await Promise.all([
      DonationModel.countDocuments({ freezedAt: { $exists: false } }),
      DonationModel.countDocuments({
        status: DonationStatusEnum.Available,
        freezedAt: { $exists: false },
      }),
      DonationModel.countDocuments({ status: DonationStatusEnum.Completed }),
      DonationModel.aggregate<{ total: number }>([
        { $match: { status: DonationStatusEnum.Completed } },
        { $group: { _id: null, total: { $sum: "$quantityKg" } } },
      ]),
      UserModel.countDocuments({ role: RoleEnum.Donor }),
      UserModel.countDocuments({ role: RoleEnum.Charity }),
      RequestModel.countDocuments({}),
      RequestModel.countDocuments({ status: RequestStatusEnum.Pending }),
      RequestModel.countDocuments({ status: RequestStatusEnum.Delivered }),
      DonationModel.aggregate<{
        _id: { year: number; month: number };
        kg: number;
        donations: number;
      }>([
        {
          $match: {
            status: DonationStatusEnum.Completed,
            completedAt: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$completedAt" },
              month: { $month: "$completedAt" },
            },
            kg: { $sum: "$quantityKg" },
            donations: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
      UserModel.countDocuments({
        role: RoleEnum.Charity,
        verificationStatus: VerificationStatusEnum.Pending,
      }),
    ]);

    const kgRescued = Math.round((kgAgg[0]?.total ?? 0) * 10) / 10;

    const monthly = monthlyAgg.map((item) => ({
      month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
      kg: Math.round(item.kg * 10) / 10,
      meals: toMeals(item.kg),
      donations: item.donations,
    }));

    return res.status(200).json({
      status: "success",
      message: "Stats Retrieved Successfully",
      data: {
        overview: {
          totalDonations,
          activeDonations,
          completedDonations,
          kgRescued,
          mealsRescued: toMeals(kgRescued),
          totalDonors,
          totalCharities,
          totalRequests,
          pendingRequests,
          deliveredRequests,
          // إصلاح: نسبة المطابقة = الطلبات اللي اتسلمت من إجمالي الطلبات،
          // مش من إجمالي التبرعات
          matchRate: percentage(deliveredRequests, totalRequests),
          pendingCharities,
          avgKgPerDonation:
            completedDonations === 0
              ? 0
              : Math.round((kgRescued / completedDonations) * 10) / 10,
        },
        monthly,
      },
    });
  };

  listUsers = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    const filter: Record<string, unknown> = {
      ...(query.role && { role: query.role }),
      ...(query.q && {
        $or: [
          { firstName: { $regex: escapeRegex(query.q), $options: "i" } },
          { lastName: { $regex: escapeRegex(query.q), $options: "i" } },
          { email: { $regex: escapeRegex(query.q), $options: "i" } },
          { organizationName: { $regex: escapeRegex(query.q), $options: "i" } },
        ],
      }),
      ...(query.verificationStatus && {
        verificationStatus: query.verificationStatus,
      }),
      ...(query.blocked === "true" && { blockedAt: { $exists: true } }),
      ...(query.blocked === "false" && { blockedAt: { $exists: false } }),
    };

    const [users, total] = await Promise.all([
      UserModel.find(filter)
        .select(
          "-password -confirmEmailOTP -resetPasswordOTP -resetPasswordTokenHash -resetPasswordExpiresAt -__v",
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: "success",
      message: "Users Retrieved Successfully",
      data: { users, total, page, limit },
    });
  };

  blockUser = async (req: Request, res: Response): Promise<Response> => {
    const { userId }: IUserIdParamsDTO = req.params as { userId: string };

    const user = await UserModel.findOneAndUpdate(
      { _id: userId, role: { $ne: RoleEnum.Admin } },
      { $set: { blockedAt: new Date() } },
      { returnDocument: "after" },
    ).select(
      "-password -confirmEmailOTP -resetPasswordOTP -resetPasswordTokenHash -resetPasswordExpiresAt -__v",
    );

    if (!user) throw new NotFoundExceptions("User Not Found");

    return res.status(200).json({
      status: "success",
      message: "User Blocked Successfully",
      data: { user },
    });
  };

  unblockUser = async (req: Request, res: Response): Promise<Response> => {
    const { userId }: IUserIdParamsDTO = req.params as { userId: string };

    const user = await UserModel.findOneAndUpdate(
      { _id: userId },
      { $unset: { blockedAt: true } },
      { returnDocument: "after" },
    ).select(
      "-password -confirmEmailOTP -resetPasswordOTP -resetPasswordTokenHash -resetPasswordExpiresAt -__v",
    );

    if (!user) throw new NotFoundExceptions("User Not Found");

    return res.status(200).json({
      status: "success",
      message: "User Unblocked Successfully",
      data: { user },
    });
  };

  // توثيق أو رفض حساب جمعية
  verifyCharity = async (req: Request, res: Response): Promise<Response> => {
    const { userId }: IUserIdParamsDTO = req.params as { userId: string };
    const { status, note }: IVerifyCharityDTO = req.body;

    const user = await UserModel.findOneAndUpdate(
      { _id: userId, role: RoleEnum.Charity },
      {
        $set: {
          verificationStatus: status as VerificationStatusEnum,
          verifiedAt: new Date(),
          verifiedBy: req.user!._id,
          ...(note !== undefined
            ? { verificationNote: note }
            : { verificationNote: "" }),
        },
      },
      { returnDocument: "after" },
    ).select(
      "-password -confirmEmailOTP -resetPasswordOTP -resetPasswordTokenHash -resetPasswordExpiresAt -__v",
    );

    if (!user) throw new NotFoundExceptions("Charity Not Found");

    return res.status(200).json({
      status: "success",
      message:
        status === VerificationStatusEnum.Approved
          ? "Charity Approved Successfully"
          : "Charity Rejected Successfully",
      data: { user },
    });
  };

  listDonations = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    const filter: Record<string, unknown> = {
      freezedAt: { $exists: false },
      ...(query.status && { status: query.status }),
      ...(query.q && {
        title: { $regex: escapeRegex(query.q), $options: "i" },
      }),
    };

    const [donations, total] = await Promise.all([
      DonationModel.find(filter)
        .populate("createdBy", "firstName lastName organizationName role")
        .populate("acceptedBy", "firstName lastName organizationName")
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

  // الأدمن يقدر يعمل توكن استعادة باسورد لأي مستخدم من غير إيميل
  issuePasswordReset = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const { userId }: IUserIdParamsDTO = req.params as {
      userId: string;
    };

    const user = await UserModel.findById(userId).select("email blockedAt");

    if (!user) throw new NotFoundExceptions("User Not Found");

    const { token, hash } = newResetToken();

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          resetPasswordTokenHash: hash,
          resetPasswordExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      },
    );

    await revokeAllSessionsForUser(user._id);

    return res.status(200).json({
      status: "success",
      message: "Password reset token generated",
      data: {
        resetToken: token,
        expiresInMinutes: 30,
      },
    });
  };

  listRequests = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const { page, limit } = parsePagination(query);

    const filter: Record<string, unknown> = {
      ...(query.status && { status: query.status }),
    };

    const [requests, total] = await Promise.all([
      RequestModel.find(filter)
        .populate("donationId", "title quantityKg status")
        .populate("charityId", "firstName lastName organizationName")
        .populate("donorId", "firstName lastName organizationName")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      RequestModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: "success",
      message: "Requests Retrieved Successfully",
      data: { requests, total, page, limit },
    });
  };
}
export default new AdminService();
