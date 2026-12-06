import assert from "node:assert/strict";
import test from "node:test";
import { departmentDeletionBlocker } from "./departments.ts";

test("a department cannot be deleted while employees remain assigned", () => {
  assert.match(departmentDeletionBlocker({ employees: 1, forms: 0, guides: 0, offices: 0 })!, /Reassign employees/);
});

test("departments with dependent records cannot be deleted", () => {
  assert.match(departmentDeletionBlocker({ employees: 0, forms: 1, guides: 0, offices: 0 })!, /forms/);
  assert.match(departmentDeletionBlocker({ employees: 0, forms: 0, guides: 1, offices: 0 })!, /guides/);
  assert.match(departmentDeletionBlocker({ employees: 0, forms: 0, guides: 0, offices: 1 })!, /offices/);
});

test("unused departments can be deleted", () => {
  assert.equal(departmentDeletionBlocker({ employees: 0, forms: 0, guides: 0, offices: 0 }), null);
});
