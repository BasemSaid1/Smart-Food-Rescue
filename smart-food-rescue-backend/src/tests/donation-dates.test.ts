import { test } from "node:test";
import assert from "node:assert/strict";
import { validateDonationDates } from "../Utils/donation-dates";

const NOW = new Date("2026-12-08T12:00:00.000Z");
const at = (hours: number): Date => new Date(NOW.getTime() + hours * 3_600_000);

const current = {
  preparedAt: at(-2),
  availableFrom: at(-1),
  expiresAt: at(6),
};

test("valid partial change passes", () => {
  assert.equal(
    validateDonationDates({
      current,
      changes: { expiresAt: at(10) },
      now: NOW,
    }),
    null,
  );
});

test("expiresAt before the current availableFrom is refused", () => {
  const error = validateDonationDates({
    current,
    changes: { expiresAt: at(-3) },
    now: NOW,
  });

  assert.match(error ?? "", /after availableFrom/);
});

test("availableFrom later than the current expiresAt is refused", () => {
  const error = validateDonationDates({
    current,
    changes: { availableFrom: at(7) },
    now: NOW,
  });

  assert.match(error ?? "", /after availableFrom/);
});

test("availableFrom before preparedAt is refused", () => {
  const error = validateDonationDates({
    current,
    changes: { availableFrom: at(-5) },
    now: NOW,
  });

  assert.match(error ?? "", /before preparedAt/);
});

test("expiresAt in the past or preparedAt in the future is refused", () => {
  assert.match(
    validateDonationDates({
      current,
      changes: { expiresAt: at(-0.5) },
      now: NOW,
    }) ?? "",
    /after availableFrom|future/,
  );
  assert.match(
    validateDonationDates({
      current,
      changes: { preparedAt: at(1) },
      now: NOW,
    }) ?? "",
    /future/,
  );
});
