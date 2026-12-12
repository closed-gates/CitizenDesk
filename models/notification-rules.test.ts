import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ROUTING,
  allowsChannel,
  appointmentReminderDue,
  channelsFor,
  claimBatchSize,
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
  it("includes passport long lead times", () => {
    assert.ok(expiryOffsets("PASSPORT").includes(-270));
    assert.ok(expiryOffsets("PASSPORT").includes(-180));
    assert.equal(expiryOffsets("TRADE_LICENCE").includes(-270), false);
  });
});

describe("document dates", () => {
  it("rejects invalid and inverted dates, accepts leap day", () => {
    assert.equal(parseIsoDate("2024-02-29")?.toISOString().slice(0, 10), "2024-02-29");
    assert.equal(parseIsoDate("2023-02-29"), null);
    assert.ok(validateDocumentDates("2026-01-01", "2025-01-01"));
    assert.equal(validateDocumentDates("2024-02-29", "2028-02-29"), null);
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
});

describe("stale and backoff", () => {
  it("drops appointment reminders after the visit has started", () => {
    const visitAt = new Date("2026-06-10T04:00:00.000Z");
    const dueAt = new Date("2026-06-09T04:00:00.000Z");
    assert.equal(
      isStaleReminder({ type: "APPOINTMENT_REMINDER_24H", dueAt, now: new Date("2026-06-10T05:00:00.000Z"), visitAt }),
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
