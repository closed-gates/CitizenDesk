import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ROUTING,
  allowsChannel,
  appointmentDayBeforeReminderDue,
  appointmentReminderDue,
  channelsFor,
  claimBatchSize,
  documentExpiryReminderCopy,
  expiryOffsets,
  hashReference,
  inQuietHours,
  isPermanentProviderStatus,
  isRetryableProviderStatus,
  isStaleReminder,
  maskReference,
  nextBackoffSeconds,
  parseIsoDate,
  shouldSkipForQuietHours,
  uniqueNotificationKey,
  validateDocumentDates,
  zonedWallTimeToUtc,
  type NotificationType,
} from "./notification-rules.ts";

describe("routing table", () => {
  it("emails only major events", () => {
    const emailTypes: NotificationType[] = [
      "FORM_ACCEPTED",
      "PAYMENT_SUCCESSFUL",
      "APPOINTMENT_CONFIRMED",
      "APPOINTMENT_RESCHEDULED",
      "APPOINTMENT_CANCELLED",
      "APPOINTMENT_REMINDER_24H",
      "APPOINTMENT_REMINDER_2H",
      "APPOINTMENT_REMINDER_DAY_BEFORE",
      "DOCUMENT_EXPIRY_FALLBACK",
    ];
    for (const type of emailTypes) assert.deepEqual(channelsFor(type), ["EMAIL"]);
  });

  it("never emails minor or expiry push events", () => {
    const pushOnly: NotificationType[] = [
      "APPLICATION_SUBMITTED",
      "APPLICATION_STATUS_UPDATE",
      "PAYMENT_PENDING",
      "PAYMENT_FAILED",
      "MISSING_INFORMATION",
      "DOCUMENT_EXPIRY",
    ];
    for (const type of pushOnly) {
      assert.deepEqual(ROUTING[type], ["PUSH"]);
      assert.equal(allowsChannel(type, "EMAIL"), false);
      assert.equal(allowsChannel(type, "PUSH"), true);
    }
  });
});

describe("expiry offsets", () => {
  it("uses Bangladesh lead times per document kind, always including the near-term 30/14/7/1 window", () => {
    assert.deepEqual([...expiryOffsets("PASSPORT")], [-365, -180, -30, -14, -7, -1]);
    assert.deepEqual([...expiryOffsets("TRADE_LICENCE")], [-60, -30, -14, -7, -3, -1]);
    assert.deepEqual([...expiryOffsets("DRIVING_LICENCE")], [-60, -30, -14, -7, -1]);
    assert.deepEqual([...expiryOffsets("VEHICLE_FITNESS")], [-30, -14, -7, -1]);
    assert.deepEqual([...expiryOffsets("CUSTOM")], [-30, -14, -7, -1]);
    for (const kind of ["PASSPORT", "TRADE_LICENCE", "DRIVING_LICENCE", "VEHICLE_FITNESS", "CUSTOM"] as const) {
      for (const day of [-30, -14, -7, -1]) assert.ok(expiryOffsets(kind).includes(day), `${kind} missing ${day}`);
    }
  });

  it("names the expiry date and asks the citizen to renew", () => {
    const copy = documentExpiryReminderCopy({
      documentType: "Passport",
      expiryOn: "2027-01-20",
      offsetDays: -7,
    });
    assert.equal(copy.title, "Renew your Passport");
    assert.match(copy.body, /20 January 2027/);
    assert.match(copy.body, /in 7 days/i);
    assert.match(copy.body, /Renew it before it expires/i);
    const sixMonths = documentExpiryReminderCopy({
      documentType: "Passport",
      expiryOn: "2027-06-20",
      offsetDays: -180,
    });
    assert.match(sixMonths.body, /about 6 months/i);
  });
});

describe("document dates", () => {
  it("rejects invalid, inverted, and future issue dates, accepts leap day", () => {
    assert.equal(parseIsoDate("2024-02-29")?.toISOString().slice(0, 10), "2024-02-29");
    assert.equal(parseIsoDate("2023-02-29"), null);
    assert.ok(validateDocumentDates("2026-01-01", "2025-01-01", "2026-12-13"));
    assert.equal(validateDocumentDates("2024-02-29", "2028-02-29", "2026-12-13"), null);
    assert.match(
      validateDocumentDates("2026-12-20", "2027-12-20", "2026-12-13") ?? "",
      /Issue date cannot be in the future/i,
    );
    assert.equal(validateDocumentDates("2026-12-13", "2027-12-13", "2026-12-13"), null);
  });
});

describe("quiet hours", () => {
  it("detects a window that spans midnight in Asia/Dhaka", () => {
    const late = zonedWallTimeToUtc("2026-06-01", 23, 30, "Asia/Dhaka")!;
    const early = zonedWallTimeToUtc("2026-06-02", 5, 0, "Asia/Dhaka")!;
    const midday = zonedWallTimeToUtc("2026-06-02", 12, 0, "Asia/Dhaka")!;
    assert.equal(inQuietHours(late, "Asia/Dhaka", 22 * 60, 6 * 60), true);
    assert.equal(inQuietHours(early, "Asia/Dhaka", 22 * 60, 6 * 60), true);
    assert.equal(inQuietHours(midday, "Asia/Dhaka", 22 * 60, 6 * 60), false);
  });

  it("never applies quiet hours to emails or appointment reminders", () => {
    const during = zonedWallTimeToUtc("2026-06-01", 23, 30, "Asia/Dhaka")!;
    assert.equal(
      shouldSkipForQuietHours("APPOINTMENT_REMINDER_24H", "EMAIL", during, "Asia/Dhaka", 22 * 60, 6 * 60),
      false,
    );
    assert.equal(
      shouldSkipForQuietHours("FORM_ACCEPTED", "EMAIL", during, "Asia/Dhaka", 22 * 60, 6 * 60),
      false,
    );
    assert.equal(
      shouldSkipForQuietHours("DOCUMENT_EXPIRY", "PUSH", during, "Asia/Dhaka", 22 * 60, 6 * 60),
      true,
    );
  });
});

describe("appointment reminders", () => {
  it("skips reminders already past when confirmed late", () => {
    const visitOn = "2026-06-10";
    const slot = "10:00";
    const confirmedLate = zonedWallTimeToUtc("2026-06-10", 9, 0, "Asia/Dhaka")!;
    assert.equal(appointmentReminderDue(visitOn, slot, 24, "Asia/Dhaka", confirmedLate), null);
    assert.equal(appointmentReminderDue(visitOn, slot, 2, "Asia/Dhaka", confirmedLate), null);
  });

  it("schedules both reminders when confirmed early", () => {
    const confirmed = zonedWallTimeToUtc("2026-06-01", 9, 0, "Asia/Dhaka")!;
    const r24 = appointmentReminderDue("2026-06-10", "10:00", 24, "Asia/Dhaka", confirmed);
    const r2 = appointmentReminderDue("2026-06-10", "10:00", 2, "Asia/Dhaka", confirmed);
    assert.ok(r24);
    assert.ok(r2);
    assert.ok(r24!.getTime() < r2!.getTime());
  });

  it("schedules the opted-in day-before morning reminder", () => {
    const confirmed = zonedWallTimeToUtc("2026-06-01", 9, 0, "Asia/Dhaka")!;
    const due = appointmentDayBeforeReminderDue("2026-06-10", "Asia/Dhaka", 9, confirmed);
    assert.ok(due);
    const confirmedLate = zonedWallTimeToUtc("2026-06-09", 12, 0, "Asia/Dhaka")!;
    assert.equal(appointmentDayBeforeReminderDue("2026-06-10", "Asia/Dhaka", 9, confirmedLate), null);
  });
});

describe("stale and backoff", () => {
  it("drops appointment reminders after the visit has started", () => {
    const visitAt = new Date("2026-06-10T04:00:00.000Z");
    const dueAt = new Date("2026-06-09T04:00:00.000Z");
    assert.equal(
      isStaleReminder({ type: "APPOINTMENT_REMINDER_24H", dueAt, now: new Date("2026-06-10T05:00:00.000Z"), visitAt }),
      true,
    );
    assert.equal(
      isStaleReminder({
        type: "APPOINTMENT_REMINDER_DAY_BEFORE",
        dueAt,
        now: new Date("2026-06-10T05:00:00.000Z"),
        visitAt,
      }),
      true,
    );
  });

  it("classifies provider statuses and backs off", () => {
    assert.equal(isRetryableProviderStatus(429), true);
    assert.equal(isRetryableProviderStatus(503), true);
    assert.equal(isPermanentProviderStatus(401), true);
    assert.equal(nextBackoffSeconds(0), 60);
    assert.equal(nextBackoffSeconds(99), 10_800);
    assert.equal(claimBatchSize(10_000), 100);
  });
});

describe("identity helpers", () => {
  it("masks references and builds stable unique keys", () => {
    assert.equal(maskReference("AB12345678").endsWith("5678"), true);
    assert.equal(hashReference("ab-1"), hashReference("AB-1"));
    assert.equal(
      uniqueNotificationKey({
        sourceKind: "appointment",
        sourceId: "a1",
        notificationType: "APPOINTMENT_REMINDER_24H",
        dueAtIso: "2026-01-01T00:00:00.000Z",
        channel: "EMAIL",
        recipientKey: "u1",
      }),
      "appointment|a1|APPOINTMENT_REMINDER_24H|2026-01-01T00:00:00.000Z|EMAIL|u1",
    );
  });
});
