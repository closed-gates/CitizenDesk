import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canManageOfficeDepartment,
  canManageWalkthrough,
  canReviewServiceRules,
  canSaveProgress,
  isActiveAdmin,
  officeManagementScope,
} from "./roles.ts";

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

test("approved employees edit walkthroughs only in their department; admins edit all", () => {
  const admin = { role: "ADMIN", status: "ACTIVE", department: null };
  const dip = { role: "GOV_EMPLOYEE", status: "ACTIVE", department: "Department of Immigration and Passports" };
  const pending = { role: "GOV_EMPLOYEE", status: "PENDING", department: "Department of Immigration and Passports" };
  const citizen = { role: "CITIZEN", status: "ACTIVE", department: null };
  assert.equal(canManageWalkthrough(admin, "Bangladesh Police"), true);
  assert.equal(canManageWalkthrough(dip, "Department of Immigration and Passports"), true);
  assert.equal(canManageWalkthrough(dip, "Bangladesh Police"), false);
  assert.equal(canManageWalkthrough(pending, "Department of Immigration and Passports"), false);
  assert.equal(canManageWalkthrough(citizen, "Department of Immigration and Passports"), false);
});

test("only active admins can manage offices; government employees and citizens are denied", () => {
  const admin = { role: "ADMIN", status: "ACTIVE", department: null };
  const nidEmp = { role: "GOV_EMPLOYEE", status: "ACTIVE", department: "National Identity Registration Wing" };
  const pendingEmp = { role: "GOV_EMPLOYEE", status: "PENDING", department: "National Identity Registration Wing" };
  const rejectedEmp = { role: "GOV_EMPLOYEE", status: "REJECTED", department: "National Identity Registration Wing" };
  const citizen = { role: "CITIZEN", status: "ACTIVE", department: null };

  assert.equal(officeManagementScope(admin), null);
  assert.equal(officeManagementScope(nidEmp), undefined);
  assert.equal(officeManagementScope(pendingEmp), undefined);
  assert.equal(officeManagementScope(rejectedEmp), undefined);
  assert.equal(officeManagementScope(citizen), undefined);

  assert.equal(canManageOfficeDepartment(admin, "Department of Immigration and Passports"), true);
  assert.equal(canManageOfficeDepartment(nidEmp, "National Identity Registration Wing"), false);
  assert.equal(canManageOfficeDepartment(nidEmp, "Department of Immigration and Passports"), false);
  assert.equal(canManageOfficeDepartment(pendingEmp, "National Identity Registration Wing"), false);
  assert.equal(canManageOfficeDepartment(citizen, "National Identity Registration Wing"), false);
});
