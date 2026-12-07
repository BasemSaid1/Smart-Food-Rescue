import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateEligibility } from "../Utils/ai/eligibility";
import { rankCharities, rankDonations, WEIGHTS } from "../Utils/ai/rules";
import {
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";

const NOW = new Date("2026-12-06T12:00:00.000Z");
const hours = (value: number): number => value * 60 * 60 * 1000;
const at = (offsetHours: number): Date =>
  new Date(NOW.getTime() + hours(offsetHours));

const baseDonation = {
  category: FoodCategoryEnum.Cooked,
  quantityKg: 10,
  preparedAt: at(-2),
  storageType: StorageTypeEnum.Chilled,
  expiresAt: at(6),
  location: { lat: 30.0444, lng: 31.2357 },
};

const charity = (
  id: string,
  overrides: Partial<{
    location: { lat: number; lng: number };
    capacityKg: number;
    acceptedCategories: FoodCategoryEnum[];
  }> = {},
) => ({
  _id: { toString: () => id },
  firstName: "Test",
  lastName: id,
  location: { lat: 30.05, lng: 31.24 },
  capacityKg: 50,
  acceptedCategories: [FoodCategoryEnum.Cooked],
  ...overrides,
});

test("expired donation is not eligible", () => {
  const result = evaluateEligibility({
    donation: { ...baseDonation, preparedAt: at(-30), expiresAt: at(-1) },
    charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
    now: NOW,
  });

  assert.equal(result.eligible, false);
  assert.match(result.reasons.join(" "), /expired/);
});

test("pickup window over the storage estimate is not eligible", () => {
  const result = evaluateEligibility({
    donation: {
      ...baseDonation,
      preparedAt: at(-30),
      storageType: StorageTypeEnum.Ambient,
      expiresAt: at(10),
    },
    charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
    now: NOW,
  });

  assert.equal(result.eligible, false);
  assert.equal(result.safeHours, 4);
  assert.equal(result.windowHours, 40);
  assert.match(result.reasons.join(" "), /over the 4h estimate/);
});

test("a window exactly at the estimate stays eligible", () => {
  const result = evaluateEligibility({
    donation: {
      ...baseDonation,
      preparedAt: at(-2),
      storageType: StorageTypeEnum.Ambient,
      expiresAt: at(2),
    },
    charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
    now: NOW,
  });

  assert.equal(result.eligible, true);
  assert.equal(result.windowHours, 4);
});

test("category the charity does not accept is not eligible", () => {
  const result = evaluateEligibility({
    donation: baseDonation,
    charity: { acceptedCategories: [FoodCategoryEnum.Bakery] },
    now: NOW,
  });

  assert.equal(result.eligible, false);
  assert.match(result.reasons.join(" "), /does not accept Cooked/);
});

test("an empty acceptedCategories list means the charity accepts anything", () => {
  const result = evaluateEligibility({
    donation: baseDonation,
    charity: {},
    now: NOW,
  });

  assert.equal(result.eligible, true);
});

test("rankCharities drops ineligible charities and keeps them in rejected", () => {
  const result = rankCharities({
    donation: baseDonation,
    charities: [
      charity("close-wrong-category", {
        location: { lat: 30.045, lng: 31.236 },
        acceptedCategories: [FoodCategoryEnum.Bakery],
      }),
      charity("far-right-category", {
        location: { lat: 30.12, lng: 31.32 },
        acceptedCategories: [FoodCategoryEnum.Cooked],
      }),
    ],
    now: NOW,
  });

  assert.deepEqual(
    result.ranked.map((item) => item.id),
    ["far-right-category"],
  );
  assert.deepEqual(
    result.rejected.map((item) => item.id),
    ["close-wrong-category"],
  );
});

test("the score breakdown adds up to the score and respects the weights", () => {
  const result = rankCharities({
    donation: baseDonation,
    charities: [charity("only")],
    now: NOW,
  });

  const item = result.ranked[0];
  assert.ok(item);

  const sum =
    item.breakdown.distance +
    item.breakdown.capacity +
    item.breakdown.urgency +
    item.breakdown.category;

  assert.ok(Math.abs(sum - item.score) < 0.001);
  assert.ok(item.breakdown.distance <= WEIGHTS.distance);
  assert.equal(item.breakdown.capacity, WEIGHTS.capacity);
  assert.equal(item.breakdown.category, WEIGHTS.category);
});

test("capacity fit beats a slightly closer but too small charity", () => {
  const result = rankCharities({
    donation: { ...baseDonation, quantityKg: 60 },
    charities: [
      charity("small-near", {
        location: { lat: 30.046, lng: 31.237 },
        capacityKg: 10,
      }),
      charity("big-farther", {
        location: { lat: 30.07, lng: 31.27 },
        capacityKg: 100,
      }),
    ],
    now: NOW,
  });

  assert.deepEqual(
    result.ranked.map((item) => item.id),
    ["big-farther", "small-near"],
  );
});

test("rankDonations needs a charity location and filters by category", () => {
  const empty = rankDonations({
    charity: {},
    donations: [
      { ...baseDonation, _id: { toString: () => "d1" }, title: "Rice" },
    ],
    now: NOW,
  });
  assert.equal(empty.ranked.length, 0);

  const result = rankDonations({
    charity: {
      location: { lat: 30.0459, lng: 31.2406 },
      capacityKg: 100,
      acceptedCategories: [FoodCategoryEnum.Bakery],
    },
    donations: [
      { ...baseDonation, _id: { toString: () => "cooked" }, title: "Rice" },
      {
        ...baseDonation,
        _id: { toString: () => "bakery" },
        title: "Bread",
        category: FoodCategoryEnum.Bakery,
      },
    ],
    now: NOW,
  });

  assert.deepEqual(
    result.ranked.map((item) => item.id),
    ["bakery"],
  );
  assert.deepEqual(
    result.rejected.map((item) => item.id),
    ["cooked"],
  );
});

test("a donation that is not available yet is not eligible", () => {
  const result = evaluateEligibility({
    donation: { ...baseDonation, availableFrom: at(3) },
    charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
    now: NOW,
  });

  assert.equal(result.eligible, false);
  assert.equal(result.checks.availableNow, false);
  assert.match(result.reasons.join(" "), /not available for pickup yet/);
});

test("a donation that is already available is eligible", () => {
  const result = evaluateEligibility({
    donation: { ...baseDonation, availableFrom: at(-1) },
    charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
    now: NOW,
  });

  assert.equal(result.eligible, true);
});

test("a missing or invalid preparedAt makes the donation not eligible", () => {
  for (const preparedAt of [undefined, new Date("not a date")]) {
    const result = evaluateEligibility({
      donation: {
        ...baseDonation,
        preparedAt: preparedAt as unknown as Date,
      },
      charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
      now: NOW,
    });

    assert.equal(result.eligible, false);
    assert.equal(result.checks.validData, false);
    assert.match(result.reasons.join(" "), /missing or invalid/);
  }
});

test("preparedAt after expiresAt makes the donation not eligible", () => {
  const result = evaluateEligibility({
    donation: { ...baseDonation, preparedAt: at(8), expiresAt: at(6) },
    charity: { acceptedCategories: [FoodCategoryEnum.Cooked] },
    now: NOW,
  });

  assert.equal(result.eligible, false);
  assert.equal(result.checks.validData, false);
});

test("rankDonations drops donations that are not available yet", () => {
  const { ranked, rejected } = rankDonations({
    charity: {
      location: { lat: 30.05, lng: 31.24 },
      capacityKg: 50,
      acceptedCategories: [FoodCategoryEnum.Cooked],
    },
    donations: [
      {
        ...baseDonation,
        _id: { toString: () => "later" },
        title: "Later",
        availableFrom: at(3),
      },
      {
        ...baseDonation,
        _id: { toString: () => "now" },
        title: "Now",
        availableFrom: at(-1),
      },
    ],
    now: NOW,
  });

  assert.deepEqual(
    ranked.map((item) => item.id),
    ["now"],
  );
  assert.deepEqual(
    rejected.map((item) => item.id),
    ["later"],
  );
});
