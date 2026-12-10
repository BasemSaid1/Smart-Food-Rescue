import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allowedOrigins,
  corsOptions,
  isAllowedOrigin,
} from "../Utils/cors/cors";
import { env } from "../Config/config.service";

type OriginCallback = (error: Error | null, allow?: boolean) => void;
const originFn = corsOptions.origin as (
  origin: string | undefined,
  callback: OriginCallback,
) => void;

const decide = (origin?: string): { error: Error | null; allow?: boolean } => {
  let result: { error: Error | null; allow?: boolean } = { error: null };
  originFn(origin, (error, allow) => {
    result = { error, ...(allow === undefined ? {} : { allow }) };
  });
  return result;
};

test("credentials are on so the session cookies travel with the request", () => {
  assert.equal(corsOptions.credentials, true);
});

test("origins come from WHITELIST, never a wildcard", () => {
  (env as { WHITELIST?: string }).WHITELIST =
    "http://localhost:5173, http://localhost:4173";

  assert.deepEqual(allowedOrigins(), [
    "http://localhost:5173",
    "http://localhost:4173",
  ]);
  assert.equal(allowedOrigins().includes("*"), false);
  assert.equal(isAllowedOrigin("http://localhost:5173"), true);
  assert.equal(isAllowedOrigin("https://evil.example"), false);
});

test("an unknown origin is refused and a whitelisted one is allowed", () => {
  const blocked = decide("https://evil.example");
  assert.ok(blocked.error instanceof Error);

  const allowed = decide("http://localhost:5173");
  assert.equal(allowed.error, null);
  assert.equal(allowed.allow, true);
});

test("a request without an Origin header is not a CORS request", () => {
  const result = decide(undefined);
  assert.equal(result.error, null);
  assert.equal(result.allow, true);
});

test("the preflight advertises the headers the frontend sends", () => {
  assert.ok(corsOptions.allowedHeaders?.includes("X-CSRF-Token"));
  assert.ok(corsOptions.allowedHeaders?.includes("Accept-Language"));
  assert.ok(corsOptions.allowedHeaders?.includes("Content-Type"));
  assert.ok(corsOptions.methods?.includes("PATCH"));
  assert.ok(corsOptions.methods?.includes("OPTIONS"));
  assert.equal(corsOptions.maxAge, 600);
  assert.equal(corsOptions.optionsSuccessStatus, 204);
});
