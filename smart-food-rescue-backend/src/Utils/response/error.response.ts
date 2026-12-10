import { NextFunction, Request, Response } from "express";
import { env } from "../../Config/config.service";
import { translate } from "../i18n/messages";
import { localizeBody } from "../../Middlewares/localize.middleware";

export interface IError extends Error {
  statusCode?: number;
}

export class ApplicationExceptions extends Error {
  constructor(
    message: string,
    public statusCode: number = 400,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = this.constructor.name;
  }
}

export class BadRequestsExceptions extends ApplicationExceptions {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 400, options);
  }
}

export class NotFoundExceptions extends ApplicationExceptions {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 404, options);
  }
}

export class UnauthorizedExceptions extends ApplicationExceptions {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 401, options);
  }
}

export class ForbiddenExceptions extends ApplicationExceptions {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 403, options);
  }
}

export class ConflictExceptions extends ApplicationExceptions {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 409, options);
  }
}

export class TooManyRequestsExceptions extends ApplicationExceptions {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 429, options);
  }
}

const GENERIC_SERVER_MESSAGE = "Something went wrong, please try again later";

export const globalErrorHandler = (
  err: IError,
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const statusCode = err.statusCode || 500;
  const isDev = env.MODE === "DEVELOPMENT";
  // أخطاء السيرفر (500) ممكن يكون فيها تفاصيل داخلية: رسالة Mongoose،
  // اسم collection، مسار ملف. المستخدم بياخد رسالة عامة، والتفاصيل بتتسجل
  // في اللوج بس. أخطاء التحقق (4xx) رسايلها مقصودة للمستخدم.
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error(err);
  }

  const lang = req.lang ?? "en";
  const body = localizeBody(
    {
      message: err.message || "something went wrong",
      cause: err.cause,
    },
    lang,
  ) as { message?: string };

  res.status(statusCode).json({
    // رسالة الخطأ بتظهر للمستخدم، فبتتبعت بلغة الواجهة
    message: isServerError
      ? GENERIC_SERVER_MESSAGE
      : translate(body.message ?? err.message, lang),
    ...(isDev && { stack: err.stack }),
    ...(!isServerError && { cause: (body as { cause?: unknown }).cause }),
  });
};
