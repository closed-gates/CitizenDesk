import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateFee, parseFeeInput, workingDate, type FeeSchedule } from "./fee-calculation.ts";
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
