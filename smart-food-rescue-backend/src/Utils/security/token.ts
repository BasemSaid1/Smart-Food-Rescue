import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { JwtPayload, Secret, sign, SignOptions, verify } from "jsonwebtoken";
import { HUserDocument, UserModel } from "../../DB/Models/user.model";
import { SessionModel } from "../../DB/Models/session.model";
import { RoleEnum } from "../enums/user.enum";
import { env } from "../../Config/config.service";
import {
  BadRequestsExceptions,
  UnauthorizedExceptions,
} from "../response/error.response";

export enum TokenTypeEnum {
  Access = "Access",
  Refresh = "Refresh",
}

export interface ITokenPayload extends JwtPayload {
  _id: string;
  role: RoleEnum;
  // رقم الجلسة: موجود في الـ access والـ refresh، وكل طلب بيتأكد إن الجلسة لسه شغالة
  sid?: string;
}

export const generateToken = ({
  payload,
  secret,
  options,
}: {
  payload: object;
  secret: Secret;
  options: SignOptions;
}) => {
  return sign(payload, secret, options);
};

export const verifyToken = ({
  token,
  secret,
}: {
  token: string;
  secret: Secret;
}): ITokenPayload => {
  return verify(token, secret) as ITokenPayload;
};

const getSignature = (type: TokenTypeEnum, role: RoleEnum): string => {
  if (type === TokenTypeEnum.Access) {
    if (role === RoleEnum.Admin) return env.ACCESS_ADMIN_SIGNATURE;
    if (role === RoleEnum.Charity) return env.ACCESS_CHARITY_SIGNATURE;
    return env.ACCESS_DONOR_SIGNATURE;
  }
  if (role === RoleEnum.Admin) return env.REFRESH_ADMIN_SIGNATURE;
  if (role === RoleEnum.Charity) return env.REFRESH_CHARITY_SIGNATURE;
  return env.REFRESH_DONOR_SIGNATURE;
};

const allRoles: RoleEnum[] = [RoleEnum.Admin, RoleEnum.Charity, RoleEnum.Donor];

// الـ access token مربوط بالجلسة برضه، فلما الجلسة تتقفل (logout أو تغيير باسورد)
// التوكن بيبطل شغال فورًا مش بعد ما مدته تخلص
export const createAccessToken = (
  user: HUserDocument,
  sessionId: string,
): string =>
  generateToken({
    payload: { _id: user._id.toString(), role: user.role, sid: sessionId },
    secret: getSignature(TokenTypeEnum.Access, user.role),
    options: { expiresIn: env.ACCESS_TOKEN_EXPIRES_IN },
  });

// الـ refresh token مربوط بجلسة، عشان نقدر نلغيه وندوّره
export const createRefreshToken = (
  user: HUserDocument,
  sessionId: string,
): string =>
  generateToken({
    // jti بيخلي كل توكن مختلف عن اللي قبله حتى لو اتولدوا في نفس الثانية
    payload: {
      _id: user._id.toString(),
      role: user.role,
      sid: sessionId,
      jti: randomUUID(),
    },
    secret: getSignature(TokenTypeEnum.Refresh, user.role),
    options: { expiresIn: env.REFRESH_TOKEN_EXPIRES_IN },
  });

export const decodeTokenValue = async ({
  token,
  tokenType = TokenTypeEnum.Access,
}: {
  token: string | undefined;
  tokenType?: TokenTypeEnum;
}): Promise<{ user: HUserDocument; decoded: ITokenPayload }> => {
  if (!token) {
    throw new UnauthorizedExceptions("missing access token");
  }

  let decoded: ITokenPayload | undefined;

  for (const role of allRoles) {
    try {
      decoded = verifyToken({ token, secret: getSignature(tokenType, role) });
      break;
    } catch {
      continue;
    }
  }

  if (!decoded?._id) {
    throw new UnauthorizedExceptions("invalid or expired token");
  }

  const user = await UserModel.findById(decoded._id);
  if (!user) {
    throw new BadRequestsExceptions("Account not found");
  }

  if (user.blockedAt) {
    throw new UnauthorizedExceptions("Account is blocked");
  }

  // توكنات الـ access لازم تبقى مربوطة بجلسة شغالة. التوكن القديم من غير sid
  // بيترفض، والفرونت بيجدد تلقائيًا من الـ refresh token
  if (tokenType === TokenTypeEnum.Access) {
    if (!decoded.sid || !Types.ObjectId.isValid(decoded.sid)) {
      throw new UnauthorizedExceptions("invalid or expired token");
    }

    const activeSession = await SessionModel.exists({
      _id: decoded.sid,
      userId: user._id,
      revokedAt: { $exists: false },
    });

    if (!activeSession) {
      throw new UnauthorizedExceptions("Session expired, please sign in again");
    }
  }

  return { user, decoded };
};

export const decodeToken = async ({
  authorization,
  tokenType = TokenTypeEnum.Access,
}: {
  authorization: string | undefined;
  tokenType?: TokenTypeEnum;
}): Promise<{ user: HUserDocument; decoded: ITokenPayload }> => {
  if (!authorization) {
    throw new UnauthorizedExceptions("missing authorization header");
  }

  const [bearer, token] = authorization.split(" ");

  if (bearer !== "Bearer" || !token) {
    throw new UnauthorizedExceptions("invalid authorization format");
  }

  return decodeTokenValue({ token, tokenType });
};
