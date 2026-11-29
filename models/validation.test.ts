import assert from "node:assert/strict";
import { test } from "node:test";
import { validateProfile, validateSignup } from "./validation.ts";

const base = {
  name: "Rahim Uddin",
  email: "Rahim@Example.com ",
  phone: "01712 345678",
  password: "longenough",
  role: "CITIZEN",
};

test("accepts a citizen and normalises email", () => {
  const r = validateSignup(base);
  assert.ok(r.ok);
  assert.equal(r.data.email, "rahim@example.com");
  assert.equal(r.data.department, null);
});

test("nobody can sign up as admin", () => {
  assert.equal(validateSignup({ ...base, role: "ADMIN" }).ok, false);
});

test("government employees must name a department", () => {
  assert.equal(validateSignup({ ...base, role: "GOV_EMPLOYEE" }).ok, false);
  assert.ok(
    validateSignup({ ...base, role: "GOV_EMPLOYEE", department: "Department of Immigration and Passports" }).ok,
  );
});

test("rejects short passwords and bad phones", () => {
  assert.equal(validateSignup({ ...base, password: "short" }).ok, false);
  assert.equal(validateSignup({ ...base, phone: "abc" }).ok, false);
});

test("account setup keeps the chosen role and never accepts admin", () => {
  const r = validateProfile({
    phone: "01712 345678",
    role: "GOV_EMPLOYEE",
    department: "Department of Immigration and Passports",
  });
  assert.ok(r.ok);
  assert.equal(r.data.role, "GOV_EMPLOYEE");
  assert.equal(validateProfile({ phone: "01712 345678", role: "ADMIN" }).ok, false);
});
