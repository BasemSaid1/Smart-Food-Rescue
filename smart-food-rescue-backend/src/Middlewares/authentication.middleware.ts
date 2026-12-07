import { NextFunction, Request, Response } from "express";
import {
  TokenTypeEnum,
  decodeTokenValue,
} from "../Utils/security/token";
import { RoleEnum } from "../Utils/enums/user.enum";
import { ForbiddenExceptions } from "../Utils/response/error.response";
import { ACCESS_COOKIE, parseCookies } from "../Utils/security/cookies";

// التوكن بييجي من الكوكي (الفرونت) أو من هيدر Authorization (سكربتات / curl)
const readToken = (
  req: Request,
): { token: string | undefined; source: "cookie" | "bearer" | "none" } => {
  const header = req.headers.authorization;
  if (header) {
    const [bearer, token] = header.split(" ");
    if (bearer === "Bearer" && token) return { token, source: "bearer" };
    return { token: undefined, source: "bearer" };
  }

  const cookie = parseCookies(req.headers.cookie)[ACCESS_COOKIE];
  if (cookie) return { token: cookie, source: "cookie" };

  return { token: undefined, source: "none" };
};

export const authentication = (
  tokenType: TokenTypeEnum = TokenTypeEnum.Access,
) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const { token, source } = readToken(req);

    const { user, decoded } = await decodeTokenValue({ token, tokenType });

    req.user = user;
    req.decoded = decoded;
    req.authSource = source;
    next();
  };
};

export const authorization = (...roles: RoleEnum[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new ForbiddenExceptions("Not authorized");
    }

    if (!roles.includes(req.user.role)) {
      throw new ForbiddenExceptions("Not authorized to access this resource");
    }

    next();
  };
};
