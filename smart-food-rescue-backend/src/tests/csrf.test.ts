import { test } from "node:test";
import assert from "node:assert/strict";
import type { NextFunction, Request, Response } from "express";
import {
  csrfProtection,
  isSessionlessPath,
} from "../Middlewares/csrf.middleware";
import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  REFRESH_COOKIE,
} from "../Utils/security/cookies";
import { errorMessageOf, errorStatus } from "./helpers";

const TOKEN = "csrf-token-123";

const cookieHeader = (values: Record<string, string>): string =>
  Object.entries(values)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");

// بينفذ الميدل وير ويرجع هل كمّل للراوت ولا وقف
const run = (
  req: Partial<Request>,
): { nextCalled: boolean } => {
  let nextCalled = false;
  const next = (() => {
    nextCalled = true;
  }) as NextFunction;

  csrfProtection(req as Request, {} as Response, next);

  return { nextCalled };
};

test("login and signup are the only auth paths without a session check", () => {
  assert.equal(isSessionlessPath("/api/v1/auth/login"), true);
  assert.equal(isSessionlessPath("/api/v1/auth/signup"), true);
  assert.equal(isSessionlessPath("/api/v1/auth/forgot-password"), true);
  assert.equal(isSessionlessPath("/api/v1/auth/reset-password"), true);
  assert.equal(isSessionlessPath("/api/v1/auth/verify-email"), true);
  // مسارات بتستخدم الجلسة، فلازم تتفحص
  assert.equal(isSessionlessPath("/api/v1/auth/refresh-token"), false);
  assert.equal(isSessionlessPath("/api/v1/auth/logout"), false);
  assert.equal(isSessionlessPath("/api/v1/auth/resend-verification"), false);
  // السلاش الأخير مايفرقش
  assert.equal(isSessionlessPath("/api/v1/auth/login/"), true);
});

test("logging in with an old session cookie still works", () => {
  const result = run({
    method: "POST",
    path: "/api/v1/auth/login",
    headers: { cookie: cookieHeader({ [ACCESS_COOKIE]: "old" }) },
  });

  assert.equal(result.nextCalled, true);
});

test("refresh-token now needs the csrf header because it uses the refresh cookie", () => {
  const withoutToken = {
    method: "POST",
    path: "/api/v1/auth/refresh-token",
    headers: { cookie: cookieHeader({ [REFRESH_COOKIE]: "refresh" }) },
  };

  assert.equal(errorStatus(catchError(withoutToken)), 403);

  const withToken = run({
    ...withoutToken,
    headers: {
      cookie: cookieHeader({ [REFRESH_COOKIE]: "refresh", [CSRF_COOKIE]: TOKEN }),
      "x-csrf-token": TOKEN,
    },
  });

  assert.equal(withToken.nextCalled, true);
});

test("logout and resend-verification are covered too", () => {
  for (const path of [
    "/api/v1/auth/logout",
    "/api/v1/auth/resend-verification",
  ]) {
    const error = catchError({
      method: "POST",
      path,
      headers: { cookie: cookieHeader({ [ACCESS_COOKIE]: "access" }) },
    });

    assert.equal(errorStatus(error), 403, path);
  }
});

test("a csrf token that does not match the cookie is refused", () => {
  const error = catchError({
    method: "PATCH",
    path: "/api/v1/requests/64b000000000000000000000/cancel",
    headers: {
      cookie: cookieHeader({ [ACCESS_COOKIE]: "access", [CSRF_COOKIE]: TOKEN }),
      "x-csrf-token": "another-token",
    },
  });

  assert.equal(errorStatus(error), 403);
  assert.match(errorMessageOf(error), /CSRF/);
});

test("reads, bearer scripts and cookie-less requests are not blocked", () => {
  const read = run({
    method: "GET",
    path: "/api/v1/donations",
    headers: { cookie: cookieHeader({ [ACCESS_COOKIE]: "access" }) },
  });
  assert.equal(read.nextCalled, true);

  const script = run({
    method: "POST",
    path: "/api/v1/donations",
    headers: {
      authorization: "Bearer token",
      cookie: cookieHeader({ [ACCESS_COOKIE]: "access" }),
    },
  });
  assert.equal(script.nextCalled, true);

  const anonymous = run({
    method: "POST",
    path: "/api/v1/donations",
    headers: {},
  });
  assert.equal(anonymous.nextCalled, true);
});

function catchError(req: Partial<Request>): unknown {
  try {
    run(req);
    return null;
  } catch (error) {
    return error;
  }
}
