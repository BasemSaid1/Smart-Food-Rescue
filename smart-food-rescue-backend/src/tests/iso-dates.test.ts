import { test } from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import {
  hasExplicitZone,
  isoInstant,
  parseInstant,
} from "../Utils/dates/iso-date";
import { validateDonationDates } from "../Utils/donation-dates";
import { validation } from "../Middlewares/validation.middleware";
import { schedulePickupSchema } from "../Modules/Request/request.validation";
import { listChatSchema } from "../Modules/Chat/chat.validation";

const ISO = "2026-12-10T14:30:00.000Z";

test("an ISO instant with Z or an offset is read as the same moment", () => {
  assert.equal(parseInstant(ISO)?.toISOString(), ISO);
  assert.equal(
    parseInstant("2026-12-10T16:30:00+02:00")?.toISOString(),
    ISO,
  );
  assert.equal(parseInstant(new Date(ISO))?.toISOString(), ISO);
});

test("a datetime-local value without a timezone is not silently shifted", () => {
  // دي القيمة اللي بتيجي من input datetime-local: من غير Z أو offset.
  // تفسيرها بتوقيت السيرفر كان بيزحلق الموعد ساعتين-تلاتة
  assert.equal(parseInstant("2026-12-10T14:30"), null);
  assert.equal(parseInstant("2026-12-10 14:30:00"), null);
  assert.equal(parseInstant("2026-12-10"), null);
  assert.equal(hasExplicitZone("2026-12-10T14:30"), false);
  assert.equal(hasExplicitZone(ISO), true);
});

test("garbage is refused, not turned into an invalid date", () => {
  assert.equal(parseInstant("not a date"), null);
  assert.equal(parseInstant(""), null);
  assert.equal(parseInstant(undefined), null);
  assert.equal(parseInstant(Number.NaN), null);
});

test("the zod schema accepts a Date or an ISO string and refuses the rest", () => {
  const schema = isoInstant("Invalid preparedAt date");

  assert.equal(schema.safeParse(ISO).success, true);
  assert.equal(schema.safeParse(new Date(ISO)).success, true);

  const naive = schema.safeParse("2026-12-10T14:30");
  assert.equal(naive.success, false);

  const parsed = schema.safeParse(ISO);
  assert.ok(parsed.success && parsed.data instanceof Date);
  assert.equal(parsed.success && parsed.data.toISOString(), ISO);
});

test("date validation accepts ISO strings as well as Date objects", () => {
  const current = {
    preparedAt: new Date("2026-12-10T10:00:00.000Z"),
    availableFrom: new Date("2026-12-10T11:00:00.000Z"),
    expiresAt: new Date("2026-12-10T18:00:00.000Z"),
  };

  assert.equal(
    validateDonationDates({
      current,
      changes: { expiresAt: "2026-12-10T20:00:00.000Z" },
      now: new Date("2026-12-10T12:00:00.000Z"),
    }),
    null,
  );

  assert.match(
    validateDonationDates({
      current,
      changes: { expiresAt: "2026-12-10T10:30:00.000Z" },
      now: new Date("2026-12-10T12:00:00.000Z"),
    }) ?? "",
    /after availableFrom/,
  );

  // نص من غير منطقة زمنية مرفوض، مش بيتفسر بتوقيت السيرفر
  assert.match(
    validateDonationDates({
      current,
      changes: { expiresAt: "2026-12-10T20:00" },
      now: new Date("2026-12-10T12:00:00.000Z"),
    }) ?? "",
    /Invalid expiresAt date/,
  );
});

// بيرجّع الخطأ اللي الـ middleware بيرميه أو null لو عدّى
const runValidation = (
  schema: Parameters<typeof validation>[0],
  req: Record<string, unknown>,
): { error: unknown; req: Record<string, unknown> } => {
  try {
    validation(schema)(
      req as never,
      {} as never,
      () => undefined,
    );
    return { error: null, req };
  } catch (error) {
    return { error, req };
  }
};

test("the validation middleware hands the service a real Date, not a string", () => {
  const requestId = new Types.ObjectId().toString();

  const ok = runValidation(schedulePickupSchema, {
    params: { requestId },
    body: { scheduledAt: ISO, windowMinutes: "30" },
  });

  assert.equal(ok.error, null);

  const body = ok.req.body as { scheduledAt: Date; windowMinutes: number };
  // ده اللي كان بيوقع 500: الـ service بتنادي scheduledAt.getTime()
  assert.ok(body.scheduledAt instanceof Date);
  assert.equal(body.scheduledAt.toISOString(), ISO);
  assert.equal(body.windowMinutes, 30);
});

test("a datetime-local value is refused at the door with a clear message", () => {
  const requestId = new Types.ObjectId().toString();

  const naive = runValidation(schedulePickupSchema, {
    params: { requestId },
    body: { scheduledAt: "2026-12-10T14:30" },
  });

  assert.ok(naive.error);
  const message = (naive.error as Error).message;
  assert.match(message, /Validation Error/);
});

test("query values stay raw strings for the services that read them", () => {
  const result = runValidation(listChatSchema, {
    params: { requestId: new Types.ObjectId().toString() },
    query: { limit: "10", before: ISO },
  });

  assert.equal(result.error, null);
  assert.equal((result.req.query as { limit: unknown }).limit, "10");
});

test("a chat cursor without a timezone is refused too", () => {
  const result = runValidation(listChatSchema, {
    params: { requestId: new Types.ObjectId().toString() },
    query: { before: "2026-12-10T14:30" },
  });

  assert.ok(result.error);
});
