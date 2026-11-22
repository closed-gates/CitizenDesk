import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canCitizenEdit,
  pickAssignee,
  todayInDhaka,
  validateReview,
  validateVisitDate,
} from "./application-workflow.ts";

const today = "2026-11-22"; // a Sunday

test("citizens can edit drafts and rejected applications only", () => {
  assert.deepEqual((["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"] as const).map(canCitizenEdit), [
    true,
    false,
    false,
    true,
  ]);
});

test("today is taken in Bangladesh time", () => {
  assert.equal(todayInDhaka(new Date("2026-11-22T19:30:00Z")), "2026-11-23"); // 01:30 in Dhaka
});

test("a rejection must say why and what to do", () => {
  assert.equal(validateReview({ decision: "reject", rejectionReason: "Bad", nextSteps: "Fix it" }, today).ok, false);
  const r = validateReview(
    {
      decision: "reject",
      rejectionReason: "  The father's NID number does not match the NID database. ",
      nextSteps: "Correct the father's NID number from his card and submit again.",
    },
    today,
  );
  assert.ok(r.ok && r.data.decision === "reject");
  assert.equal(r.data.rejectionReason, "The father's NID number does not match the NID database.");
});

test("an approval says whether the citizen visits or when documents are ready", () => {
  assert.equal(validateReview({ decision: "approve" }, today).ok, false);
  assert.ok(validateReview({ decision: "approve", afterApproval: "OFFICE_VISIT" }, today).ok);
  assert.equal(validateReview({ decision: "approve", afterApproval: "READY_BY_DATE" }, today).ok, false);
  assert.equal(
    validateReview({ decision: "approve", afterApproval: "READY_BY_DATE", readyBy: "2026-11-21" }, today).ok,
    false,
  );
  const r = validateReview({ decision: "approve", afterApproval: "READY_BY_DATE", readyBy: "2026-12-10" }, today);
  assert.ok(r.ok && r.data.decision === "approve" && r.data.readyBy === "2026-12-10");
});

test("visit dates: tomorrow to 60 days ahead, never Friday or Saturday", () => {
  assert.equal(validateVisitDate("2026-11-22", today).ok, false); // today
  assert.equal(validateVisitDate("2026-11-27", today).ok, false); // Friday
  assert.equal(validateVisitDate("2026-11-28", today).ok, false); // Saturday
  assert.equal(validateVisitDate("2027-01-31", today).ok, false); // 70 days
  assert.ok(validateVisitDate("2026-11-23", today).ok); // Monday
  assert.equal(validateVisitDate("23/11/2026", today).ok, false);
});

test("applications go to the least busy employee", () => {
  assert.equal(pickAssignee([]), null);
  assert.equal(
    pickAssignee([
      { userId: "b", open: 3 },
      { userId: "a", open: 1 },
      { userId: "c", open: 1 },
    ]),
    "a",
  );
});
