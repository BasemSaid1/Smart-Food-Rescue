import { NextFunction, Request, Response } from "express";
import { Lang, translate } from "../Utils/i18n/messages";

interface IIssueLike {
  message?: string;
  [key: string]: unknown;
}

interface IBodyLike {
  message?: unknown;
  cause?: unknown;
  [key: string]: unknown;
}

// بنترجم أي رسالة راجعة للفرونت للغة الواجهة الحالية،
// سواء رسالة نجاح أو رسالة فشل تحقق.
const translateIssues = (cause: unknown, lang: Lang): unknown => {
  if (!Array.isArray(cause)) return cause;

  return cause.map((entry) => {
    if (!entry || typeof entry !== "object") return entry;
    const item = entry as { issues?: IIssueLike[] };
    if (!Array.isArray(item.issues)) return entry;

    return {
      ...item,
      issues: item.issues.map((issue) => ({
        ...issue,
        ...(typeof issue.message === "string"
          ? { message: translate(issue.message, lang) }
          : {}),
      })),
    };
  });
};

export const localizeBody = (body: unknown, lang: Lang): unknown => {
  if (!body || typeof body !== "object") return body;

  const typed = body as IBodyLike;
  const result: IBodyLike = { ...typed };

  if (typeof typed.message === "string")
    result.message = translate(typed.message, lang);

  if (typed.cause !== undefined)
    result.cause = translateIssues(typed.cause, lang);

  return result;
};

// ميدل وير واحد بيغطي كل الردود، فمش محتاجين نترجم في كل سيرفس
export const localizeResponse = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const originalJson = res.json.bind(res);

  res.json = ((body: unknown) =>
    originalJson(localizeBody(body, req.lang ?? "en"))) as Response["json"];

  next();
};
