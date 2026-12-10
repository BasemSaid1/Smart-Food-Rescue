import { NextFunction, Request, Response } from "express";
import { Lang, parseLang, translate } from "../Utils/i18n/messages";

// لغة الواجهة الحالية: الفرونت بيبعتها في Accept-Language مع كل طلب،
// وبنستخدمها في ترجمة رسائل الرد والأخطاء.
export const language = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const header = req.headers["accept-language"];
  req.lang = parseLang(Array.isArray(header) ? header[0] : header);
  next();
};

export const messageFor = (
  req: Request,
  message: string,
  lang?: Lang,
): string => translate(message, lang ?? req.lang ?? "en");
