import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applicationAllowsVisit,
  buildVisitDays,
  chooseVisitSlot,
  citizenMayChangeVisit,
  citizenRescheduleBlockedReason,
  citizenRescheduleOutcome,
  dayBefore,
  declineReason,
  earliestOpenSlot,
  formatSlotLabel,
  heldSlotOpen,
  slotsForHours,
} from "./appointment-rules.ts";

const hours = { sun: "", mon: "9:00 AM - 11:00 AM", tue: "09:00-11:00", wed: "", thu: "", fri: "Closed", sat: "" };

test("opening hours become 30-minute slots, and closed text does not", () => {
  assert.deepEqual(slotsForHours("9:00 AM - 11:00 AM"), ["09:00", "09:30", "10:00", "10:30"]);
  assert.deepEqual(slotsForHours("09:00 to 10:00"), ["09:00", "09:30"]);
  assert.deepEqual(slotsForHours("Closed"), []);
  assert.equal(formatSlotLabel("09:30"), "9:30 AM");
  assert.equal(formatSlotLabel("16:00"), "4:00 PM");
});

test("the calendar disables closed weekdays, holidays, and full slots", () => {
  const days = buildVisitDays({
    today: "2026-12-06",
    weeklyHours: hours,
    closedDates: ["2026-12-08"],
    capacity: 1,
    taken: [{ date: "2026-12-07", start: "09:00", count: 1 }],
  });
  const monday = days.find((day) => day.date === "2026-12-07");
  const holiday = days.find((day) => day.date === "2026-12-08");
  const friday = days.find((day) => day.date === "2026-12-11");
  assert.equal(monday?.slots.find((slot) => slot.start === "09:00")?.full, true);
  assert.equal(monday?.slots.find((slot) => slot.start === "09:30")?.full, false);
  assert.equal(holiday?.closed, true);
  assert.equal(friday?.closed, true);
  assert.equal(days[0].date, "2026-12-07");
  assert.equal(days.at(-1)?.date, "2027-02-04");
  const year = buildVisitDays({
    today: "2026-12-06",
    weeklyHours: hours,
    closedDates: [],
    capacity: 1,
    taken: [],
    maxDays: 365,
  });
  assert.equal(year.length, 365);
  assert.equal(year.at(-1)?.date, "2027-12-06");
});

test("a reschedule must be a free different slot, and the reminder moves to the day before", () => {
  const days = buildVisitDays({
    today: "2026-12-06",
    weeklyHours: hours,
    closedDates: [],
    capacity: 2,
    taken: [],
  });
  const crowded = buildVisitDays({
    today: "2026-12-06",
    weeklyHours: hours,
    closedDates: [],
    capacity: 1,
    taken: [{ date: "2026-12-07", start: "09:00", count: 1 }],
  });
  const same = chooseVisitSlot(crowded, "2026-12-07", "09:00", { date: "2026-12-07", start: "09:00" }, "Bring the original");
  assert.equal(same.ok && same.unchanged, true);
  const closed = buildVisitDays({ today: "2026-12-06", weeklyHours: hours, closedDates: ["2026-12-07"], capacity: 1, taken: [] });
  assert.equal(chooseVisitSlot(closed, "2026-12-07", "09:00", { date: "2026-12-07", start: "09:00" }, "").ok, false);
  const next = chooseVisitSlot(days, "2026-12-07", "10:00", { date: "2026-12-07", start: "09:00" }, "Travel");
  assert.equal(next.ok && next.unchanged, false);
  if (next.ok) {
    assert.equal(next.data.reason, "Travel");
    assert.equal(dayBefore(next.data.date), "2026-12-06");
  }
  assert.equal(chooseVisitSlot(days, "2026-12-11", "09:00", null, "").ok, false);
  assert.equal(chooseVisitSlot(days, "2026-12-07", "09:00", null, "x".repeat(301)).ok, false);
  assert.equal(declineReason("Too short").ok, false);
  assert.equal(declineReason("   ").ok, false);
  assert.equal(declineReason("The office cannot take this visit that week.").ok, true);
});

test("changing the time of an existing visit waits for the office", () => {
  assert.deepEqual(citizenRescheduleOutcome({ status: "CONFIRMED", reschedulePending: false, timeChanged: true }), { status: "SCHEDULED", reschedulePending: true });
  assert.deepEqual(citizenRescheduleOutcome({ status: "SCHEDULED", reschedulePending: true, timeChanged: false }), { status: "SCHEDULED", reschedulePending: true });
  assert.deepEqual(citizenRescheduleOutcome({ status: "DECLINED", reschedulePending: false, timeChanged: true }), { status: "SCHEDULED", reschedulePending: true });
});

test("a citizen may change a visit only once before office review", () => {
  assert.equal(
    citizenMayChangeVisit({
      reschedulePending: false,
      citizenRescheduleUsed: false,
      applicationOk: true,
      queueLocked: false,
    }),
    true,
  );
  assert.equal(
    citizenMayChangeVisit({
      reschedulePending: true,
      citizenRescheduleUsed: true,
      applicationOk: true,
      queueLocked: false,
    }),
    false,
  );
  assert.equal(
    citizenMayChangeVisit({
      reschedulePending: false,
      citizenRescheduleUsed: true,
      applicationOk: true,
      queueLocked: false,
    }),
    false,
  );
  assert.match(
    citizenRescheduleBlockedReason({ reschedulePending: true, citizenRescheduleUsed: true }) ?? "",
    /waiting for the office/i,
  );
});

test("a submitted form takes the earliest open time for the original documents", () => {
  const days = buildVisitDays({
    today: "2026-12-06",
    weeklyHours: hours,
    closedDates: ["2026-12-08"],
    capacity: 1,
    taken: [{ date: "2026-12-07", start: "09:00", count: 1 }],
  });
  assert.deepEqual(earliestOpenSlot(days), { date: "2026-12-07", start: "09:30" });
  const closed = buildVisitDays({ today: "2026-12-06", weeklyHours: { mon: "" }, closedDates: [], capacity: 1, taken: [] });
  assert.equal(earliestOpenSlot(closed), null);
  assert.equal(applicationAllowsVisit("SUBMITTED"), true);
  assert.equal(applicationAllowsVisit("APPROVED"), true);
  assert.equal(applicationAllowsVisit("DRAFT"), false);
  assert.equal(applicationAllowsVisit("REJECTED"), false);
});

test("an existing visit can be approved only while that time is still open", () => {
  const open = { today: "2026-12-07", nowMinutes: 8 * 60, weeklyHours: hours, closedDates: [] as string[] };
  assert.equal(heldSlotOpen({ ...open, date: "2026-12-07", start: "09:00" }).ok, true);
  assert.equal(heldSlotOpen({ ...open, nowMinutes: 9 * 60, date: "2026-12-07", start: "09:00" }).ok, false);
  assert.equal(heldSlotOpen({ ...open, date: "2026-12-06", start: "09:00" }).ok, false);
  assert.equal(heldSlotOpen({ ...open, date: "2026-12-08", start: "09:00", closedDates: ["2026-12-08"] }).ok, false);
  assert.equal(heldSlotOpen({ ...open, date: "2026-12-08", start: "12:00" }).ok, false);
  assert.equal(heldSlotOpen({ ...open, date: "2027-03-01", start: "09:00" }).ok, false);
});
