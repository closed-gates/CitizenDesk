import assert from "node:assert/strict";
import { test } from "node:test";
import { feeScheduleSchema, feeScheduleForm, takaToMinorUnits } from "./fee-schedule-rules.ts";
import { parseFeeSettings, parseFeeInput } from "./fee-calculation.ts";

const entry = {
  slug: "test-service", currency: "BDT", baseCents: 3500, expressCents: 2200,
  standardMin: 7, standardMax: 10, expressMin: 2, expressMax: 3,
  lateShortCents: 800, lateLongCents: 1500,
  youthPercent: 50, youthUnder: 18, seniorFrom: 65, sample: false,
};
test("fee schedules require explicit database inputs with consistent ranges", () => {
  assert.ok(feeScheduleSchema.safeParse(entry).success);
  for (const patch of [
    { baseCents: 2147483647 }, { baseCents: -1 }, { baseCents: 1.5 }, { expressCents: 2147483648 },
    { standardMax: 1 }, { expressMin: 0 }, { expressMax: 1 },
    { youthPercent: 101 }, { seniorFrom: 10 }, { sample: undefined }, { currency: "USD" },
  ]) assert.equal(feeScheduleSchema.safeParse({ ...entry, ...patch }).success, false);
  assert.equal(feeScheduleSchema.safeParse({ slug: "test-service" }).success, false);
});
test("staff-entered taka preserves exact minor units and rejects excess precision", () => {
  assert.equal(takaToMinorUnits("12.34"), 1234);
  assert.equal(takaToMinorUnits("0"), 0);
  assert.equal(takaToMinorUnits("12.3"), 1230);
  for (const value of ["", "1.234", "-1", "1e2", "Infinity", null]) assert.ok(Number.isNaN(takaToMinorUnits(value)));
  const form = new FormData();
  form.set("baseFee", "12.34");
  form.set("youthPercent", "0");
  assert.equal(feeScheduleForm(form).baseCents, 1234);
  assert.equal(feeScheduleForm(form).youthPercent, 0);
  assert.ok(Number.isNaN(feeScheduleForm(form).standardMin));
});
test("applicant settings parsing ignores unrelated fields", () => {
  const settings = { speed: "standard", age: 34, penalty: 0 };
  assert.deepEqual(parseFeeSettings({ ...settings, services: ["someone-elses-service"], previewService: "forged" }), settings);
  assert.equal(parseFeeSettings({ ...settings, age: "" }), null);
  assert.equal(parseFeeSettings({ ...settings, penalty: 3 }), null);
});

test("fee calculations accept catalog-compatible service URLs", () => {
  const settings = { speed: "standard", age: 34, penalty: 0 };
  const service = "service-" + "a".repeat(100);
  assert.equal(parseFeeInput({ ...settings, service })?.service, service);
  assert.equal(parseFeeInput({ ...settings, service: "invalid-" }), null);
});
