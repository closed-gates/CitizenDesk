import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateFee, calculateCombinedFees, parseFeeInput, parseFeeSelection, workingDate, type FeeSchedule } from "./fee-calculation.ts";
const schedule: FeeSchedule = {
  slug: "national-id", name: "National ID renewal", currency: "BDT", sample: true,
  baseCents: 3500, expressCents: 2200, standardMin: 7, standardMax: 10, expressMin: 2, expressMax: 3,
  lateShortCents: 800, lateLongCents: 1500, youthPercent: 50, youthUnder: 18, seniorFrom: 65,
};
test("itemized estimate matches the design and preserves surcharges for exemptions", () => {
  const input = { service: "national-id", speed: "express" as const, age: 34, penalty: 1 };
  assert.equal(calculateFee(schedule, input, "2026-11-26").total, 6500);
  assert.equal(calculateFee(schedule, { ...input, age: 17 }, "2026-11-26").total, 4750);
  assert.equal(calculateFee(schedule, { ...input, age: 18 }, "2026-11-26").total, 6500);
  assert.equal(calculateFee(schedule, { ...input, age: 64 }, "2026-11-26").total, 6500);
  assert.equal(calculateFee(schedule, { ...input, age: 65 }, "2026-11-26").total, 3000);
  assert.equal(calculateFee(schedule, { ...input, speed: "standard", penalty: 0 }, "2026-11-26").total, 3500);
});
test("timeline skips Bangladesh weekend and crosses year boundaries", () => {
  assert.equal(workingDate("2026-11-26", 1), "2026-11-29");
  assert.equal(workingDate("2026-12-31", 1), "2027-01-03");
});
test("rejects malformed input and accepts age zero without coercing blanks", () => {
  const valid = { service: "national-id", speed: "standard", age: 0, penalty: 0 };
  assert.deepEqual(parseFeeInput(valid), valid);
  for (const change of [{ age: "" }, { age: -1 }, { age: 121 }, { age: 1.5 }, { penalty: 3 }, { speed: "urgent" }, { service: {} }]) {
    assert.equal(parseFeeInput({ ...valid, ...change }), null);
  }
});

test("multiple services combine base fees and apply adjustments separately", () => {
  const passport = { ...schedule, slug: "e-passport", name: "e-Passport", baseCents: 6000, expressCents: 3000, lateShortCents: 1200, expressMax: 5 };
  const input = { services: ["national-id", "e-passport"], speed: "express" as const, age: 34, penalty: 1 };
  const combined = calculateCombinedFees([schedule, passport], input, "2026-11-30")!;
  assert.equal(combined.baseTotal, 9500);
  assert.equal(combined.total, 16700);
  assert.deepEqual(combined.days, [2, 5]);
  assert.equal(combined.estimates.length, 2);
  assert.equal(calculateCombinedFees([schedule, passport], { ...input, speed: "standard", penalty: 0 }, "2026-11-30")!.total, 9500);
  assert.equal(calculateCombinedFees([schedule, passport], { ...input, age: 17 }, "2026-11-30")!.total, 11950);
  assert.equal(calculateCombinedFees([schedule, passport], { ...input, age: 65 }, "2026-11-30")!.total, 7200);
});

test("multi-service input avoids duplicate charges and rejects incomplete selections", () => {
  const input = { services: ["national-id", "national-id"], speed: "standard", age: 34, penalty: 0 };
  assert.deepEqual(parseFeeSelection(input)?.services, ["national-id"]);
  assert.equal(calculateCombinedFees([schedule], parseFeeSelection(input)!, "2026-11-30")!.total, 3500);
  assert.equal(parseFeeSelection({ ...input, services: [] }), null);
  assert.equal(parseFeeSelection({ ...input, services: [null] }), null);
  assert.equal(parseFeeSelection({ ...input, services: "national-id" }), null);
  assert.equal(calculateCombinedFees([schedule], { services: ["missing"], speed: "standard", age: 34, penalty: 0 }, "2026-11-30"), null);
  assert.equal(calculateCombinedFees([schedule, { ...schedule, slug: "different-currency", currency: "USD" }], { services: ["national-id", "different-currency"], speed: "standard", age: 34, penalty: 0 }, "2026-11-30"), null);
});
