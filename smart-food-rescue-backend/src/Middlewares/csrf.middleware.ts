import { NextFunction, Request, Response } from "express";
import { ForbiddenExceptions } from "../Utils/response/error.response";
import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  parseCookies,
} from "../Utils/security/cookies";

const UNSAFE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

// حماية CSRF بطريقة double submit: كوكي + هيدر لازم يكونوا نفس القيمة.
// الطلبات اللي بتيجي بـ Bearer (سكربتات / curl) مستثناة لأن الكوكيز مش بتتستخدم فيها
export const csrfProtection = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!UNSAFE_METHODS.includes(req.method)) return next();

  // مسارات الدخول والخروج واستعادة الباسورد مش بتعمل حاجة باسم جلسة قائمة،
  // ومحتاجة تشتغل قبل ما يبقى فيه توكن CSRF أصلًا
  if (req.path.startsWith("/api/v1/auth")) return next();

  // سكربتات و curl اللي بتبعت Bearer مش بتستخدم الكوكيز
  if (req.headers.authorization) return next();

  const cookies = parseCookies(req.headers.cookie);

  // مفيش جلسة بالكوكي = مفيش هجوم CSRF ممكن
  if (!cookies[ACCESS_COOKIE]) return next();

  const cookieToken = cookies[CSRF_COOKIE];
  const headerToken = req.headers["x-csrf-token"];

  if (
    !cookieToken ||
    typeof headerToken !== "string" ||
    headerToken !== cookieToken
  )
    throw new ForbiddenExceptions(
      "Invalid or missing CSRF token, refresh the page and try again",
    );

  next();
};
