import { test } from "node:test";
import assert from "node:assert/strict";
import { needScore } from "../Utils/ai/need";
import { reliabilityScore } from "../Utils/ai/history";
import { FoodCategoryEnum } from "../Utils/enums/donation.enum";

// بروفايل الاحتياج: نوع الطعام + الكمية المتبقية + المنطقة
test("a matching food type, open quantity and service area score the full need weight", () => {
  const result = needScore({
    need: {
      foodTypes: [FoodCategoryEnum.Cooked],
      targetKgPerWeek: 100,
      areas: ["Cairo"],
      isActive: true,
    },
    weeklyDeliveredKg: 20,
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Nasr City, Cairo",
    max: 15,
  });

  assert.equal(result.hasProfile, true);
  assert.equal(result.score, 15);
  assert.match(result.reasons.join(" "), /asks for Cooked food/);
  assert.match(result.reasons.join(" "), /80 kg still open/);
  assert.match(result.reasons.join(" "), /in Cairo/);
});

test("a food type the charity does not ask for loses the type part only", () => {
  const result = needScore({
    need: {
      foodTypes: [FoodCategoryEnum.Bakery],
      targetKgPerWeek: 100,
      areas: ["Cairo"],
      isActive: true,
    },
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    max: 15,
  });

  assert.ok(result.score < 15);
  assert.match(result.reasons.join(" "), /does not ask for Cooked food/);
});

test("a weekly target already covered adds nothing for quantity", () => {
  const result = needScore({
    need: {
      foodTypes: [FoodCategoryEnum.Cooked],
      targetKgPerWeek: 50,
      areas: ["Cairo"],
      isActive: true,
    },
    weeklyDeliveredKg: 60,
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    pickupAddress: "Cairo",
    max: 15,
  });

  assert.match(result.reasons.join(" "), /already covered/);
});

test("an empty need profile adds no reasons and no score", () => {
  const result = needScore({
    need: null,
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    max: 15,
  });

  assert.equal(result.hasProfile, false);
  assert.equal(result.score, 0);
  assert.deepEqual(result.reasons, []);
});

test("an inactive need profile is ignored", () => {
  const result = needScore({
    need: { foodTypes: [FoodCategoryEnum.Cooked], isActive: false },
    category: FoodCategoryEnum.Cooked,
    quantityKg: 10,
    max: 15,
  });

  assert.equal(result.score, 0);
});

// سجل الالتزام: مفيش سجل = درجة محايدة مش صفر
test("no delivery history gives a neutral reliability score, not zero", () => {
  const result = reliabilityScore({ max: 15, side: "charity" });

  assert.ok(result.score > 0);
  assert.ok(result.score < 15);
  assert.match(result.reasons.join(" "), /neutral score/);
});

test("good ratings and completed deliveries raise the reliability score", () => {
  const result = reliabilityScore({
    stats: { delivered: 9, cancelled: 1, avgRating: 5, ratedCount: 9 },
    max: 15,
    side: "charity",
  });

  // 9 من التقييم + 5.4 من نسبة التسليم = 14.4
  assert.equal(result.score, 14.4);
  assert.match(result.reasons.join(" "), /rated 5\/5/);
  assert.match(result.reasons.join(" "), /9 delivered, 1 cancelled/);
});

test("cancellations by the same side lower the reliability score", () => {
  const good = reliabilityScore({
    stats: { delivered: 8, cancelled: 2, avgRating: 4, ratedCount: 8 },
    max: 15,
    side: "donor",
  });

  const bad = reliabilityScore({
    stats: { delivered: 2, cancelled: 8, avgRating: 4, ratedCount: 2 },
    max: 15,
    side: "donor",
  });

  assert.ok(bad.score < good.score);
  assert.match(bad.reasons.join(" "), /cancelled by the donor/);
});
