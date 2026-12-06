import { NextFunction, Request, Response } from "express";
import { TokenTypeEnum, decodeToken } from "../Utils/security/token";
import { RoleEnum } from "../Utils/enums/user.enum";
import { ForbiddenExceptions } from "../Utils/response/error.response";

export const authentication = (
  tokenType: TokenTypeEnum = TokenTypeEnum.Access,
) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const { user, decoded } = await decodeToken({
      authorization: req.headers.authorization,
      tokenType,
    });

    req.user = user;
    req.decoded = decoded;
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
