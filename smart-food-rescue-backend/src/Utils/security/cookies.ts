import { randomBytes } from "node:crypto";
import { CookieOptions, Response } from "express";
import { env } from "../../Config/config.service";

export const ACCESS_COOKIE = "sfr_access";
export const REFRESH_COOKIE = "sfr_refresh";
export const CSRF_COOKIE = "sfr_csrf";

// التوكنز في كوكيز HttpOnly، والـ CSRF في كوكي عادي عشان الفرونت يقراه
// ويبعته في هيدر مع كل طلب بيكتب
const baseOptions = (maxAgeMs: number, path = "/"): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: env.MODE === "PRODUCTION",
  path,
  maxAge: maxAgeMs,
});

export const setAuthCookies = (
  res: Response,
  { accessToken, refreshToken }: { accessToken: string; refreshToken: string },
): void => {
  res.cookie(
    ACCESS_COOKIE,
    accessToken,
    baseOptions(env.ACCESS_TOKEN_EXPIRES_IN * 1000),
  );
  res.cookie(
    REFRESH_COOKIE,
    refreshToken,
    baseOptions(env.REFRESH_TOKEN_EXPIRES_IN * 1000, "/api/v1/auth"),
  );
  res.cookie(CSRF_COOKIE, randomBytes(24).toString("hex"), {
    ...baseOptions(env.REFRESH_TOKEN_EXPIRES_IN * 1000),
    httpOnly: false,
  });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie(ACCESS_COOKIE, { path: "/" });
  res.clearCookie(REFRESH_COOKIE, { path: "/api/v1/auth" });
  res.clearCookie(CSRF_COOKIE, { path: "/" });
};

// بارسر بسيط بدل ما نضيف مكتبة جديدة
export const parseCookies = (
  header: string | undefined,
): Record<string, string> => {
  if (!header) return {};

  return header.split(";").reduce<Record<string, string>>((all, part) => {
    const index = part.indexOf("=");
    if (index === -1) return all;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name) return all;
    // كوكي بقيمة % غلط ماينفعش يوقّع الطلب بـ 500: بنستخدم القيمة زي ما هي
    try {
      all[name] = decodeURIComponent(value);
    } catch {
      all[name] = value;
    }
    return all;
  }, {});
};
