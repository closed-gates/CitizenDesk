import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bellKeyboardNext,
  canonicalInboxType,
  formatUnreadBadge,
  inAppEventKey,
  inboxCopy,
  isInternalPath,
  loginWithReturn,
  provisionalInboxHref,
  pushOpenPath,
  sourceEntityId,
  listVisibleForTests,
  visibleInboxFilter,
} from "./in-app-notification-rules.ts";

describe("in-app event keys", () => {
  it("collapses email fallback with push expiry into one event", () => {
    const due = "2026-12-13T03:00:00.000Z";
    const a = inAppEventKey({
      sourceKind: "document",
      sourceId: "doc1",
      notificationType: "DOCUMENT_EXPIRY",
      dueAtIso: due,
    });
    const b = inAppEventKey({
      sourceKind: "document",
      sourceId: "doc1",
      notificationType: "DOCUMENT_EXPIRY_FALLBACK",
      dueAtIso: due,
    });
    assert.equal(a, b);
    assert.equal(canonicalInboxType("DOCUMENT_EXPIRY_FALLBACK"), "DOCUMENT_EXPIRY");
  });

  it("keeps different due times as separate events", () => {
    const a = inAppEventKey({
      sourceKind: "document",
      sourceId: "doc1",
      notificationType: "DOCUMENT_EXPIRY",
      dueAtIso: "2026-12-01T03:00:00.000Z",
    });
    const b = inAppEventKey({
      sourceKind: "document",
      sourceId: "doc1",
      notificationType: "DOCUMENT_EXPIRY",
      dueAtIso: "2026-12-07T03:00:00.000Z",
    });
    assert.notEqual(a, b);
  });
});

describe("deep links and ownership helpers", () => {
  it("only allows internal paths", () => {
    assert.equal(isInternalPath("/forms/e-passport"), true);
    assert.equal(isInternalPath("/appointments/abc"), true);
    assert.equal(isInternalPath("//evil.com"), false);
    assert.equal(isInternalPath("https://evil.com"), false);
    assert.equal(isInternalPath("/\\evil"), false);
  });

  it("builds provisional hrefs and strips source suffixes", () => {
    assert.equal(sourceEntityId("app1:reject"), "app1");
    assert.equal(
      provisionalInboxHref({ sourceKind: "appointment", sourceId: "visit1:APPOINTMENT_CONFIRMED", notificationType: "APPOINTMENT_CONFIRMED" }),
      "/appointments/visit1",
    );
    assert.equal(
      provisionalInboxHref({
        sourceKind: "application",
        sourceId: "app1",
        notificationType: "FORM_ACCEPTED",
        payload: { form_slug: "e-passport" },
      }),
      "/forms/e-passport",
    );
    assert.equal(
      provisionalInboxHref({
        sourceKind: "document",
        sourceId: "doc1:-30",
        notificationType: "DOCUMENT_EXPIRY",
        payload: { form_slug: "e-passport" },
      }),
      "/dashboard?section=expiry-reminders",
    );
    assert.equal(isInternalPath("/dashboard?section=expiry-reminders"), true);
    assert.equal(pushOpenPath("n1"), "/notifications/go/n1");
    assert.equal(loginWithReturn("/notifications/go/n1"), "/login?callbackURL=%2Fnotifications%2Fgo%2Fn1");
  });
});

describe("unread badge", () => {
  it("caps at 99+", () => {
    assert.equal(formatUnreadBadge(0), "");
    assert.equal(formatUnreadBadge(1), "1");
    assert.equal(formatUnreadBadge(99), "99");
    assert.equal(formatUnreadBadge(100), "99+");
    assert.equal(formatUnreadBadge(1000), "99+");
  });
});

describe("scheduled visibility", () => {
  it("hides future reminders until due", () => {
    const now = new Date("2026-12-13T12:00:00.000Z");
    assert.equal(visibleInboxFilter(new Date("2026-12-13T11:00:00.000Z"), now), true);
    assert.equal(visibleInboxFilter(new Date("2026-12-13T13:00:00.000Z"), now), false);
  });
});

describe("copy", () => {
  it("prefers payload title/body then typed defaults", () => {
    assert.deepEqual(inboxCopy("APPLICATION_STATUS_UPDATE", { title: "Queue", body: "Desk 2" }), {
      title: "Queue",
      body: "Desk 2",
    });
    assert.equal(inboxCopy("FORM_ACCEPTED", { service_name: "NID" }).title, "Application approved");
  });
});

describe("inbox visibility counts", () => {
  it("counts only due unread rows", () => {
    const now = new Date("2026-06-01T12:00:00.000Z");
    const counts = listVisibleForTests(
      [
        { dueAt: new Date("2026-05-01T12:00:00.000Z"), readAt: null },
        { dueAt: new Date("2026-07-01T12:00:00.000Z"), readAt: null },
        { dueAt: new Date("2026-05-15T12:00:00.000Z"), readAt: now },
      ],
      now,
    );
    assert.equal(counts.visible, 2);
    assert.equal(counts.unread, 1);
  });
});

describe("bell keyboard accessibility", () => {
  it("opens, moves focus, activates, and closes", () => {
    let state = { open: false, focusIndex: -1, itemCount: 3 };
    state = bellKeyboardNext(state, "ArrowDown");
    assert.equal(state.open, true);
    assert.equal(state.focusIndex, 0);
    state = bellKeyboardNext(state, "ArrowDown");
    assert.equal(state.focusIndex, 1);
    state = bellKeyboardNext(state, "End");
    assert.equal(state.focusIndex, 2);
    const activated = bellKeyboardNext(state, "Enter");
    assert.equal(activated.activateIndex, 2);
    const closed = bellKeyboardNext(state, "Escape");
    assert.equal(closed.open, false);
    assert.equal(closed.close, true);
  });
});

describe("cross-user path isolation (rules)", () => {
  it("does not encode another user's id into open paths beyond the notification id", () => {
    // Ownership is enforced in openInAppNotification; open path only carries inbox id.
    assert.match(pushOpenPath("only-mine"), /^\/notifications\/go\/only-mine$/);
  });
});
