import { Request, Response } from "express";
import { parsePagination } from "../../Utils/pagination";
import { IUpdateProfileDTO, IUserIdParamsDTO } from "./user.dto";
import { NotFoundExceptions } from "../../Utils/response/error.response";
import { UserModel } from "../../DB/Models/user.model";
import { RoleEnum } from "../../Utils/enums/user.enum";

class UserService {
  constructor() {}

  getProfile = async (req: Request, res: Response): Promise<Response> => {
    const user = await UserModel.findById(req.user!._id)
      .select("-password -confirmEmailOTP -resetPasswordOTP -__v")
      .lean();

    if (!user) {
      throw new NotFoundExceptions("User Not Found");
    }

    return res.status(200).json({
      status: "success",
      message: "Profile Retrieved Successfully",
      data: { user },
    });
  };

  updateProfile = async (req: Request, res: Response): Promise<Response> => {
    const body: IUpdateProfileDTO = req.body;

    const user = await UserModel.findByIdAndUpdate(
      req.user!._id,
      { ...body, $inc: { __v: 1 } },
      { new: true, runValidators: true },
    ).select("-password -confirmEmailOTP -resetPasswordOTP -__v");

    if (!user) throw new NotFoundExceptions("User Not Found");

    return res.status(200).json({
      status: "success",
      message: "Profile Updated Successfully",
      data: { user },
    });
  };

  listCharities = async (req: Request, res: Response): Promise<Response> => {
    const query = req.query as unknown as Record<string, string | undefined>;
    const q = query.q;
    const { page, limit } = parsePagination(query);

    const filter: Record<string, unknown> = {
      role: RoleEnum.Charity,
      blockedAt: { $exists: false },
      ...(q && {
        $or: [
          { organizationName: { $regex: q, $options: "i" } },
          { address: { $regex: q, $options: "i" } },
        ],
      }),
    };

    const [charities, total] = await Promise.all([
      UserModel.find(filter)
        .select(
          "firstName lastName organizationName address location capacityKg acceptedCategories verificationStatus",
        )
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: "success",
      message: "Charities Retrieved Successfully",
      data: { charities, total, page, limit },
    });
  };

  getUserById = async (req: Request, res: Response): Promise<Response> => {
    const { userId }: IUserIdParamsDTO = req.params as { userId: string };

    const user = await UserModel.findById(userId)
      .select("-password -confirmEmailOTP -resetPasswordOTP -__v")
      .lean();

    if (!user) throw new NotFoundExceptions("User Not Found");

    return res.status(200).json({
      status: "success",
      message: "User Retrieved Successfully",
      data: { user },
    });
  };
}
export default new UserService();
