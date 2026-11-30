import assert from "node:assert/strict";
import { test } from "node:test";
import { canReviewServiceRules, canSaveProgress, isActiveAdmin } from "./roles.ts";

test("only an active admin passes the admin gate", () => {
  assert.equal(isActiveAdmin({ role: "ADMIN", status: "ACTIVE" }), true);
  assert.equal(isActiveAdmin({ role: "ADMIN", status: "PENDING" }), false);
  assert.equal(isActiveAdmin({ role: "CITIZEN", status: "ACTIVE" }), false);
  assert.equal(isActiveAdmin({ role: "GOV_EMPLOYEE", status: "ACTIVE" }), false);
  assert.equal(isActiveAdmin({ role: "GOV_EMPLOYEE", status: "PENDING" }), false);
});

test("only citizens save progress; only approved staff review service rules", () => {
  const citizen = { role: "CITIZEN", status: "ACTIVE" };
  const employee = { role: "GOV_EMPLOYEE", status: "ACTIVE" };
  const pending = { role: "GOV_EMPLOYEE", status: "PENDING" };
  const admin = { role: "ADMIN", status: "ACTIVE" };
  assert.deepEqual([citizen, employee, pending, admin].map(canSaveProgress), [true, false, false, false]);
  assert.deepEqual([citizen, employee, pending, admin].map(canReviewServiceRules), [false, true, false, true]);
});
test("only citizens save fee estimates", () => {
  assert.equal(canSaveProgress({ role: "CITIZEN", status: "ACTIVE" }), true);
  assert.equal(canSaveProgress({ role: "ADMIN", status: "ACTIVE" }), false);
  assert.equal(canSaveProgress({ role: "GOV_EMPLOYEE", status: "PENDING" }), false);
});
