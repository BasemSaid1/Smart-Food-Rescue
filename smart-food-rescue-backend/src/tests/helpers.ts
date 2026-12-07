import type { Request, Response } from "express";

export interface IFakeCookie {
  name: string;
  value: string;
}

export interface IFakeResponse {
  status?: number;
  body?: unknown;
  cookies?: IFakeCookie[];
  cleared?: string[];
}

// req/res وهميين عشان نستدعي الـ service handlers من غير سيرفر
export const fakeRes = (): { res: Response; out: IFakeResponse } => {
  const out: IFakeResponse = { cookies: [], cleared: [] };

  const res = {
    status(code: number) {
      out.status = code;
      return res;
    },
    json(payload: unknown) {
      out.body = payload;
      return res;
    },
    cookie(name: string, value: string) {
      out.cookies?.push({ name, value });
      return res;
    },
    clearCookie(name: string) {
      out.cleared?.push(name);
      return res;
    },
  };

  return { res: res as unknown as Response, out };
};

export const fakeReq = (value: Record<string, unknown>): Request =>
  value as unknown as Request;

export const errorStatus = (error: unknown): number | undefined => {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    const value = (error as { statusCode?: unknown }).statusCode;
    return typeof value === "number" ? value : undefined;
  }
  return undefined;
};

export const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
