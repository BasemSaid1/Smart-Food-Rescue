import { Request, Response } from "express";

import {
  IForgotPasswordDTO,
  ILoginDTO,
  IResetPasswordDTO,
  ISignupDTO,
  IVerifyEmailDTO,
} from "./auth.dto";

import { UserModel } from "../../DB/Models/user.model";

import {
  BadRequestsExceptions,
  ConflictExceptions,
  UnauthorizedExceptions,
} from "../../Utils/response/error.response";

import { compareHash } from "../../Utils/security/hash";

import { TokenTypeEnum, decodeTokenValue } from "../../Utils/security/token";

import {
  createSession,
  hashToken,
  newResetToken,
  revokeAllSessionsForUser,
  revokeSession,
  rotateSession,
} from "../../Utils/security/session";


import {
  REFRESH_COOKIE,
  clearAuthCookies,
  parseCookies,
  setAuthCookies,
} from "../../Utils/security/cookies";

import { RoleEnum, VerificationStatusEnum } from "../../Utils/enums/user.enum";

import { FoodCategoryEnum } from "../../Utils/enums/donation.enum";
import { env } from "../../Config/config.service";
import {
  consumeVerificationCode,
  deliverVerificationCode,
  newVerificationCode,
  sendResetEmail,
} from "../../Utils/security/email-verification";
import type { IDeliveryResult } from "../../Utils/security/email-verification";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

// التوكن ممكن ييجي من الكوكي أو البودي أو الهيدر
const readRefreshToken = (req: Request): string | undefined => {
  const cookies = parseCookies(req.headers.cookie);
  const fromCookie = cookies[REFRESH_COOKIE];

  if (fromCookie) return fromCookie;

  const fromBody = (req.body as { refreshToken?: string } | undefined)
    ?.refreshToken;

  if (fromBody) return fromBody;

  const header = req.headers.authorization;

  if (header?.startsWith("Bearer ")) {
    return header.slice(7);
  }

  return undefined;
};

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

    const checkUserExists = await UserModel.findOne({
      email,
    }).select("email");

    if (checkUserExists) {
      throw new ConflictExceptions("Email already exists");
    }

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

          ...(role === RoleEnum.Charity && {
            verificationStatus: VerificationStatusEnum.Pending,

            acceptedCategories:
              acceptedCategories && acceptedCategories.length > 0
                ? (acceptedCategories as FoodCategoryEnum[])
                : Object.values(FoodCategoryEnum),

            ...(capacityKg !== undefined && {
              capacityKg,
            }),
          }),
        },
      ],
      {
        validateBeforeSave: true,
      },
    );

    // كود تأكيد الإيميل: بيتبعت على البريد، ولو مفيش SMTP بيتطبع في التيرمنال
    // وبيترجع في وضع التطوير بس عشان الديمو يشتغل من غير بريد
    const verification = newVerificationCode();

    await UserModel.updateOne(
      { _id: user!._id },
      {
        $set: {
          emailVerificationCodeHash: verification.hash,
          emailVerificationExpiresAt: verification.expiresAt,
        },
      },
    );

    const delivery = await deliverVerificationCode({
      to: user!.email,
      code: verification.code,
      userName: user!.firstName,
    });

    // مفيش كود بيرجع للفرونت: الإيميل هو الطريقة الوحيدة
    const verificationPayload = {
      verified: false,
      sent: delivery.sent,
      failed: delivery.failed,
    };

    return res.status(201).json({
      status: "success",
      message: "Account Created Successfully",
      data: {
        user: {
          _id: user!._id,
          firstName: user!.firstName,
          lastName: user!.lastName,
          email: user!.email,
          role: user!.role,
        },
        verification: verificationPayload,
      },
    });
  };

  // تأكيد الإيميل بكود 6 أرقام
  verifyEmail = async (req: Request, res: Response): Promise<Response> => {
    const { email, code }: IVerifyEmailDTO = req.body;

    await consumeVerificationCode({ email, code });

    return res.status(200).json({
      status: "success",
      message: "Email Verified Successfully",
      data: { email, verified: true },
    });
  };

  // إعادة إرسال كود التأكيد لحساب مسجل
  resendVerification = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const user = await UserModel.findById(req.user!._id).select(
      "email confirmedAt firstName",
    );

    if (!user) throw new UnauthorizedExceptions("User Not Found");

    if (user.confirmedAt) {
      return res.status(200).json({
        status: "success",
        message: "This email is already verified",
        data: { verified: true, sent: false },
      });
    }

    const verification = newVerificationCode();

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          emailVerificationCodeHash: verification.hash,
          emailVerificationExpiresAt: verification.expiresAt,
        },
      },
    );

    const delivery = await deliverVerificationCode({
      to: user.email,
      code: verification.code,
      userName: user.firstName ?? "there",
    });

    return res.status(200).json({
      status: "success",
      message: delivery.sent
        ? "Verification code sent"
        : "We could not send the verification email right now, please try again",
      data: {
        verified: false,
        sent: delivery.sent,
        failed: delivery.failed,
      },
    });
  };

  login = async (req: Request, res: Response): Promise<Response> => {
    const { email, password }: ILoginDTO = req.body;

    const user = await UserModel.findOne({ email });

    if (!user || !(await compareHash(password, user.password))) {
      throw new UnauthorizedExceptions("Invalid email or password");
    }

    if (user.blockedAt) {
      throw new BadRequestsExceptions("Account is blocked");
    }

    // التوكنز في HttpOnly Cookies فقط
    const credentials = await createSession({
      user,
      req,
    });

    setAuthCookies(res, credentials);

    await UserModel.updateOne({ _id: user._id }, { lastSeen: new Date() });

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: {
        user,
      },
    });
  };

  refreshToken = async (req: Request, res: Response): Promise<Response> => {
    const token = readRefreshToken(req);

    if (!token) {
      throw new UnauthorizedExceptions("missing refresh token");
    }

    const { user, decoded } = await decodeTokenValue({
      token,
      tokenType: TokenTypeEnum.Refresh,
    });

    if (!decoded.sid) {
      throw new UnauthorizedExceptions("Session expired, please sign in again");
    }

    const credentials = await rotateSession({
      user,
      sessionId: decoded.sid,
      presentedToken: token,
    });

    setAuthCookies(res, credentials);

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: {
        user,
      },
    });
  };

  logout = async (req: Request, res: Response): Promise<Response> => {
    const token = readRefreshToken(req);

    if (token) {
      try {
        const { decoded } = await decodeTokenValue({
          token,
          tokenType: TokenTypeEnum.Refresh,
        });

        if (decoded.sid) {
          await revokeSession(decoded.sid);
        }
      } catch {
        // التوكن منتهي أو غلط: بنكمل ونمسح الكوكيز
      }
    }

    clearAuthCookies(res);

    return res.status(200).json({
      status: "success",
      message: "Logged Out Successfully",
      data: {},
    });
  };

  forgotPassword = async (req: Request, res: Response): Promise<Response> => {
    const { email }: IForgotPasswordDTO = req.body;

    const user = await UserModel.findOne({
      email,
    }).select("email blockedAt firstName");

    let delivery: IDeliveryResult | undefined;

    if (user && !user.blockedAt) {
      const { token, hash } = newResetToken();

      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            resetPasswordTokenHash: hash,
            resetPasswordExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
          },
        },
      );

      const base =
        env.FRONTEND_URL ||
        (env.WHITELIST ?? "").split(",")[0]?.trim() ||
        "http://localhost:5173";

      const link = `${base}/reset-password?token=${token}`;
      const minutes = RESET_TOKEN_TTL_MS / 60000;

      // الإيميل هو الطريقة الوحيدة: مفيش لينك بيرجع في الرد
      delivery = await sendResetEmail({
        to: email,
        link,
        minutes,
        userName: user.firstName ?? "there",
      });
    }

    // نفس الرد سواء الإيميل موجود أو لا، عشان محدش يعرف مين عنده حساب
    return res.status(200).json({
      status: "success",
      message:
        "If this email has an account, a password reset link is on its way",
      data: { failed: Boolean(delivery?.failed) },
    });
  };

  resetPassword = async (req: Request, res: Response): Promise<Response> => {
    const { token, password }: IResetPasswordDTO = req.body;

    // استهلاك ذري لمرة واحدة
    const user = await UserModel.findOneAndUpdate(
      {
        resetPasswordTokenHash: hashToken(token),
        resetPasswordExpiresAt: {
          $gt: new Date(),
        },
      },
      {
        $unset: {
          resetPasswordTokenHash: 1,
          resetPasswordExpiresAt: 1,
        },
      },
    );

    if (!user) {
      throw new BadRequestsExceptions(
        "This reset link is invalid or has expired",
      );
    }

    user.password = password;
    await user.save();

    await revokeAllSessionsForUser(user._id);

    clearAuthCookies(res);

    return res.status(200).json({
      status: "success",
      message: "Password Reset Successfully, please sign in again",
      data: {},
    });
  };
}

export default new AuthService();
