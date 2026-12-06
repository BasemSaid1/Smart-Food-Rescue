import { Request, Response } from "express";
import { IConfirmEmailDTO, ILoginDTO, ISignupDTO } from "./auth.dto";
import { UserModel } from "../../DB/Models/user.model";
import {
  BadRequestsExceptions,
  ConflictExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { compareHash } from "../../Utils/security/hash";
import { createLoginCredentials } from "../../Utils/security/token";
import {
  RoleEnum,
  VerificationStatusEnum,
} from "../../Utils/enums/user.enum";
import { FoodCategoryEnum } from "../../Utils/enums/donation.enum";

class AuthService {
  constructor() {}

  signup = async (req: Request, res: Response): Promise<Response> => {
    const {
      firstName,
      lastName,
      email,
      password,
      role,
      phone,
      address,
      organizationName,
      registrationNumber,
      capacityKg,
      acceptedCategories,
      location,
    }: ISignupDTO = req.body;

    const checkUserExists = await UserModel.findOne({ email }).select("email");
    if (checkUserExists) throw new ConflictExceptions("Email already exists");

    const [user] = await UserModel.create(
      [
        {
          firstName,
          lastName,
          email,
          password,
          role: role as RoleEnum,
          ...(phone && { phone }),
          ...(address && { address }),
          ...(organizationName && { organizationName }),
          ...(registrationNumber && { registrationNumber }),
          ...(location && { location }),
          // الجمعية بتبدأ بحالة انتظار توثيق الأدمن
          ...(role === RoleEnum.Charity && {
            verificationStatus: VerificationStatusEnum.Pending,
            acceptedCategories:
              acceptedCategories && acceptedCategories.length > 0
                ? (acceptedCategories as FoodCategoryEnum[])
                : Object.values(FoodCategoryEnum),
            ...(capacityKg !== undefined && { capacityKg }),
          }),
        },
      ],
      { validateBeforeSave: true },
    );

    return res.status(201).json({
      status: "success",
      message: "Account Created Successfully, check your email for the OTP",
      data: {
        user: {
          _id: user!._id,
          firstName: user!.firstName,
          lastName: user!.lastName,
          email: user!.email,
          role: user!.role,
        },
      },
    });
  };

  confirmEmail = async (req: Request, res: Response): Promise<Response> => {
    const { email, otp }: IConfirmEmailDTO = req.body;

    const user = await UserModel.findOne({
      email,
      confirmEmailOTP: { $exists: true },
      confirmedAt: { $exists: false },
    });

    if (!user || !user.confirmEmailOTP)
      throw new NotFoundExceptions("Invalid Account");

    if (!(await compareHash(otp, user.confirmEmailOTP)))
      throw new BadRequestsExceptions("Invalid OTP");

    await UserModel.updateOne(
      {
        email,
      },
      {
        confirmedAt: new Date(),
        $unset: { confirmEmailOTP: true },
        $inc: { __v: 1 },
      },
    );

    return res.status(200).json({ message: "Email Confirmed successfully" });
  };

  login = async (req: Request, res: Response): Promise<Response> => {
    const { email, password }: ILoginDTO = req.body;

    const user = await UserModel.findOne({
      email,
      confirmedAt: { $exists: true },
    });

    if (!user) throw new NotFoundExceptions("Invalid Account or not confirmed");

    if (user.blockedAt) throw new BadRequestsExceptions("Account is blocked");

    if (!(await compareHash(password, user.password)))
      throw new BadRequestsExceptions("Invalid password");

    const credentials = createLoginCredentials(user);

    await UserModel.updateOne({ _id: user._id }, { lastSeen: new Date() });

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: { credentials, user },
    });
  };

  refreshToken = async (req: Request, res: Response): Promise<Response> => {
    const credentials = createLoginCredentials(req.user!);

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: { credentials },
    });
  };
}
export default new AuthService();
