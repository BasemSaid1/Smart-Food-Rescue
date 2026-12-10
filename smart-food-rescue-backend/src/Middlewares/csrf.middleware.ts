import { NextFunction, Request, Response } from "express";
import { ForbiddenExceptions } from "../Utils/response/error.response";
import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  REFRESH_COOKIE,
  parseCookies,
} from "../Utils/security/cookies";

const UNSAFE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

// المسارات اللي مش معتمدة على جلسة قائمة أصلًا: الدخول والتسجيل واستعادة
// كلمة المرور وتأكيد الإيميل. دي بس اللي بتتخطى فحص CSRF.
// refresh-token و logout و resend-verification بيعتمدوا على الكوكيز،
// فبيتفحصوا زي أي مسار تاني.
const SESSIONLESS_PATHS = [
  "/api/v1/auth/signup",
  "/api/v1/auth/login",
  "/api/v1/auth/forgot-password",
  "/api/v1/auth/reset-password",
  "/api/v1/auth/verify-email",
];

// بنشيل السلاش الأخير وأي query string قبل المقارنة
export const normalizePath = (path: string): string => {
  const [base] = path.split("?");
  const clean = (base ?? path).replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
};

export const isSessionlessPath = (path: string): boolean =>
  SESSIONLESS_PATHS.includes(normalizePath(path));

// حماية CSRF بطريقة double submit: كوكي + هيدر لازم يكونوا نفس القيمة.
// الطلبات اللي بتيجي بـ Bearer (سكربتات / curl) مستثناة لأن الكوكيز مش بتتستخدم فيها
export const csrfProtection = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!UNSAFE_METHODS.includes(req.method)) return next();

  // المسارات اللي بتشتغل قبل ما يبقى فيه جلسة أصلًا
  if (isSessionlessPath(req.path)) return next();

  // سكربتات و curl اللي بتبعت Bearer مش بتستخدم الكوكيز
  if (req.headers.authorization) return next();

  const cookies = parseCookies(req.headers.cookie);

  // أي كوكي جلسة (access أو refresh) معناه إن الطلب بيتنفذ باسم الجلسة،
  // فلازم يتفحص حتى لو الـ access token نفسه خلص وقته
  if (!cookies[ACCESS_COOKIE] && !cookies[REFRESH_COOKIE]) return next();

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
