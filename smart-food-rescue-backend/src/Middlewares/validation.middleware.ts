import type { ZodType } from "zod";
import { Request, Response, NextFunction } from "express";
import { BadRequestsExceptions } from "../Utils/response/error.response";

type keyReqType = keyof Request;
type schemaType = Partial<Record<keyReqType, ZodType>>;

export const validation = (schema: schemaType) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validationErrors: Array<{
      key: keyReqType;
      issues: Array<{ message: string; path: (string | number | symbol)[] }>;
    }> = [];
    let body: unknown;

    for (const key of Object.keys(schema) as keyReqType[]) {
      const keySchema = schema[key];
      if (!keySchema) continue;

      const validationResults = keySchema.safeParse(req[key]);
      if (!validationResults.success) {
        validationErrors.push({
          key,
          issues: validationResults.error.issues.map((issue) => ({
            message: issue.message,
            path: issue.path,
          })),
        });
        continue;
      }

      // الـ body بترجع للـ request بالقيم اللي اتحققت فعلًا (Date بدل نص،
      // رقم بدل نص، والقيم الافتراضية). من غير كده الـ service كانت بتقرأ
      // النص الخام وتنده getTime على string فترمي 500.
      // الـ query بتفضل زي ما هي لأن الخدمات بتقرأها كنصوص (blocked="true").
      if (key === "body") body = validationResults.data;
    }

    if (validationErrors.length > 0) {
      throw new BadRequestsExceptions("Validation Error", {
        cause: validationErrors,
      });
    }

    if (body !== undefined) req.body = body;

    next();
  };
};
