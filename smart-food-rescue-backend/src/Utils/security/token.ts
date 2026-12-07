import { randomUUID } from "node:crypto";
import { JwtPayload, Secret, sign, SignOptions, verify } from "jsonwebtoken";
import { HUserDocument, UserModel } from "../../DB/Models/user.model";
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
  // رقم الجلسة، بيبقى في الـ refresh token بس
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

export const createAccessToken = (user: HUserDocument): string =>
  generateToken({
    payload: { _id: user._id.toString(), role: user.role },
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
