import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applicationCardSummary,
  calendarParts,
  greetingForHour,
  initialsFromName,
  renewalOverview,
} from "./dashboard-summary.ts";

describe("greetingForHour", () => {
  it("splits the day into morning, afternoon and evening", () => {
    assert.equal(greetingForHour(8), "Good morning");
    assert.equal(greetingForHour(14), "Good afternoon");
    assert.equal(greetingForHour(20), "Good evening");
  });
});

describe("initialsFromName", () => {
  it("uses the first and last names", () => {
    assert.equal(initialsFromName("Lucia Caminos"), "LC");
    assert.equal(initialsFromName("Ada"), "AD");
  });
});

describe("applicationCardSummary", () => {
  it("marks drafts and rejections as active work for the citizen", () => {
    assert.equal(applicationCardSummary({ status: "DRAFT", afterApproval: null, visitDate: null, readyBy: null }).active, true);
    assert.equal(
      applicationCardSummary({ status: "REJECTED", afterApproval: null, visitDate: null, readyBy: null }).statusLabel,
      "Action needed",
    );
  });

  it("treats a submitted form as waiting for review", () => {
    const card = applicationCardSummary({
      status: "SUBMITTED",
      afterApproval: null,
      visitDate: null,
      readyBy: null,
    });
    assert.equal(card.progress, 60);
    assert.equal(card.statusLabel, "Waiting for review");
  });

  it("asks for a visit when approval requires one and none is booked", () => {
    const card = applicationCardSummary({
      status: "APPROVED",
      afterApproval: "OFFICE_VISIT",
      visitDate: null,
      readyBy: null,
    });
    assert.equal(card.tone, "action");
    assert.equal(card.nextStep, "Book your office visit");
  });
});

describe("calendarParts", () => {
  it("formats an ISO date for the appointment badge", () => {
    assert.deepEqual(calendarParts("2026-12-10"), { month: "DEC", day: "10" });
  });
});

describe("renewalOverview", () => {
  it("counts overdue documents and shows the five nearest deadlines, including today", () => {
    const documents = [8, 7, 6, 5, 4, 3, 2].map(day => ({
      id: String(day), title: "Document " + day, expiryOn: new Date(Date.UTC(2026, 11, day)),
    }));
    const result = renewalOverview(documents, "2026-12-03");
    assert.equal(result.overdue, 1);
    assert.deepEqual(result.upcoming.map(row => [row.id, row.daysUntil]), [
      ["3", 0], ["4", 1], ["5", 2], ["6", 3], ["7", 4],
    ]);
    assert.deepEqual(renewalOverview([], "2026-12-03"), { overdue: 0, upcoming: [] });
  });
});
