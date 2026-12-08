import { Request, Response } from "express";
import {
  IForgotPasswordDTO,
  ILoginDTO,
  IResetPasswordDTO,
  ISignupDTO,
} from "./auth.dto";
import { UserModel } from "../../DB/Models/user.model";
import {
  BadRequestsExceptions,
  ConflictExceptions,
  NotFoundExceptions,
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
import { sendResetPasswordEmail } from "../../Utils/email/mailer";
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  parseCookies,
  setAuthCookies,
} from "../../Utils/security/cookies";
import { RoleEnum, VerificationStatusEnum } from "../../Utils/enums/user.enum";
import { FoodCategoryEnum } from "../../Utils/enums/donation.enum";
import { env } from "../../Config/config.service";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

// التوكن ممكن ييجي من الكوكي أو من البودي أو من الهيدر
const readRefreshToken = (req: Request): string | undefined => {
  const cookies = parseCookies(req.headers.cookie);
  const fromCookie = cookies[REFRESH_COOKIE];
  if (fromCookie) return fromCookie;

  const fromBody = (req.body as { refreshToken?: string } | undefined)
    ?.refreshToken;
  if (fromBody) return fromBody;

  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);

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
      message: "Account Created Successfully",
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

  login = async (req: Request, res: Response): Promise<Response> => {
    const { email, password }: ILoginDTO = req.body;

    const user = await UserModel.findOne({ email });

    // رسالة واحدة للإيميل الغلط والباسورد الغلط عشان مانكشفش الحسابات الموجودة،
    // والتأكد من الحظر بعد الباسورد عشان نفس السبب
    if (!user || !(await compareHash(password, user.password)))
      throw new UnauthorizedExceptions("Invalid email or password");

    if (user.blockedAt) throw new BadRequestsExceptions("Account is blocked");

    // جلسة جديدة، والتوكنز بتتحط في كوكيز HttpOnly وكمان بترجع في الرد
    // عشان السكربتات والـ curl تفضل شغالة بـ Bearer
    const credentials = await createSession({ user, req });
    setAuthCookies(res, credentials);

    await UserModel.updateOne({ _id: user._id }, { lastSeen: new Date() });

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: {
        credentials: {
          accessToken: credentials.accessToken,
          refreshToken: credentials.refreshToken,
        },
        user,
      },
    });
  };

  refreshToken = async (req: Request, res: Response): Promise<Response> => {
    const token = readRefreshToken(req);

    if (!token) throw new UnauthorizedExceptions("missing refresh token");

    const { user, decoded } = await decodeTokenValue({
      token,
      tokenType: TokenTypeEnum.Refresh,
    });

    if (!decoded.sid)
      throw new UnauthorizedExceptions("Session expired, please sign in again");

    const credentials = await rotateSession({
      user,
      sessionId: decoded.sid,
      presentedToken: token,
    });

    setAuthCookies(res, credentials);

    return res.status(200).json({
      status: "success",
      message: "Done",
      data: { credentials, user },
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
        if (decoded.sid) await revokeSession(decoded.sid);
      } catch {
        // التوكن منتهي أو غلط: بنكمل ونمسح الكوكيز برضه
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

    const user = await UserModel.findOne({ email }).select("email blockedAt");

    let resetToken: string | undefined;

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

      resetToken = token;

      const base =
        env.FRONTEND_URL ||
        (env.WHITELIST ?? "").split(",")[0]?.trim() ||
        "http://localhost:5173";
      const link = `${base}/reset-password?token=${token}`;
      const minutes = RESET_TOKEN_TTL_MS / 60000;

      // الإرسال في الخلفية، عشان وقت الرد مايكشفش إن الإيميل مسجل ولا لأ
      void sendResetPasswordEmail({ to: email, link, minutes })
        .then((sent) => {
          // من غير SMTP: الرابط بيتطبع في التطوير بس، ومش في الـ production
          if (!sent && env.MODE !== "PRODUCTION")
            console.log(
              `[resetPassword] SMTP not configured, link for ${email}: ${link} (valid ${minutes} minutes)`,
            );
          if (!sent && env.MODE === "PRODUCTION")
            console.warn(
              "[resetPassword] SMTP is not configured, no email sent",
            );
        })
        .catch((error: unknown) => {
          console.error("[resetPassword] sending the email failed", error);
        });
    }

    // نفس الرد سواء الإيميل موجود أو لا، عشان محدش يعرف مين مسجل
    const data = env.MODE === "PRODUCTION" || !resetToken ? {} : { resetToken };

    return res.status(200).json({
      status: "success",
      message:
        "If this email has an account, a password reset link has been generated",
      data,
    });
  };

  resetPassword = async (req: Request, res: Response): Promise<Response> => {
    const { token, password }: IResetPasswordDTO = req.body;

    // استهلاك ذري لمرة واحدة: التوكن بيتشال في نفس أمر البحث، فطلبين في نفس
    // اللحظة مايعدّوش الاتنين
    const user = await UserModel.findOneAndUpdate(
      {
        resetPasswordTokenHash: hashToken(token),
        resetPasswordExpiresAt: { $gt: new Date() },
      },
      { $unset: { resetPasswordTokenHash: 1, resetPasswordExpiresAt: 1 } },
    );

    if (!user)
      throw new BadRequestsExceptions(
        "This reset link is invalid or has expired",
      );

    // تحديث الباسورد بيمر على الهوك اللي بيعمل hash
    user.password = password;
    await user.save();

    // كل الجلسات القديمة بتتقفل بعد تغيير الباسورد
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
