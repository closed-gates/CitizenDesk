// MODEL: pure in-app inbox rules (keys, copy, links, badge, keyboard). No Prisma.

import type { NotificationType } from "./notification-rules";

/** Collapse channel variants of the same logical event into one inbox type. */
export function canonicalInboxType(type: string): string {
  if (type === "DOCUMENT_EXPIRY_FALLBACK") return "DOCUMENT_EXPIRY";
  return type;
}

export function inAppEventKey(input: {
  sourceKind: string;
  sourceId: string;
  notificationType: string;
  dueAtIso: string;
}): string {
  return [input.sourceKind, input.sourceId, canonicalInboxType(input.notificationType), input.dueAtIso].join("|");
}

export function sourceEntityId(sourceId: string): string {
  const head = sourceId.split(":")[0]?.trim();
  return head && head.length > 0 ? head : sourceId;
}

export function formatUnreadBadge(count: number): string {
  if (count <= 0) return "";
  if (count > 99) return "99+";
  return String(count);
}

export function isInternalPath(href: string): boolean {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  if (href.includes("://") || href.includes("\\")) return false;
  try {
    const url = new URL(href, "https://citizendesk.local");
    return url.origin === "https://citizendesk.local" && url.pathname.startsWith("/");
  } catch {
    return false;
  }
}

export function inboxCopy(
  notificationType: string,
  payload: Record<string, unknown>,
): { title: string; body: string } {
  const str = (key: string) => {
    const v = payload[key];
    return typeof v === "string" || typeof v === "number" ? String(v) : "";
  };
  if (str("title") || str("body")) {
    return { title: str("title") || "CitizenDesk", body: str("body") || str("title") };
  }
  switch (canonicalInboxType(notificationType) as NotificationType | string) {
    case "FORM_ACCEPTED":
      return {
        title: "Application approved",
        body: str("service_name") || "Your application was approved.",
      };
    case "APPLICATION_SUBMITTED":
      return { title: "Application submitted", body: str("service_name") || "We received your application." };
    case "MISSING_INFORMATION":
      return { title: "Application needs changes", body: "Open your form to see what to fix." };
    case "PAYMENT_SUCCESSFUL":
      return {
        title: "Payment successful",
        body: [str("amount"), str("currency"), str("service_names")].filter(Boolean).join(" · ") || "Your fee was paid.",
      };
    case "PAYMENT_PENDING":
      return { title: "Payment pending", body: str("body") || "Your payment is still processing." };
    case "PAYMENT_FAILED":
      return { title: "Payment failed", body: str("body") || "Your payment did not go through." };
    case "APPOINTMENT_CONFIRMED":
      return {
        title: "Visit confirmed",
        body: [str("office_name"), str("appointment_date"), str("appointment_time")].filter(Boolean).join(" · "),
      };
    case "APPOINTMENT_RESCHEDULED":
      return {
        title: "Visit rescheduled",
        body: [str("office_name"), str("appointment_date"), str("appointment_time")].filter(Boolean).join(" · "),
      };
    case "APPOINTMENT_CANCELLED":
      return {
        title: "Visit cancelled",
        body: [str("office_name"), str("appointment_date")].filter(Boolean).join(" · ") || "Your office visit was cancelled.",
      };
    case "APPOINTMENT_REMINDER_24H":
      return {
        title: "Visit tomorrow",
        body: [str("office_name"), str("appointment_time")].filter(Boolean).join(" · ") || "Your office visit is in 24 hours.",
      };
    case "APPOINTMENT_REMINDER_2H":
      return {
        title: "Visit in 2 hours",
        body: [str("office_name"), str("appointment_time")].filter(Boolean).join(" · ") || "Your office visit is soon.",
      };
    case "DOCUMENT_EXPIRY":
      return {
        title: "Document deadline",
        body: [str("document_type"), str("expiry_date")].filter(Boolean).join(" · ") || "A tracked document needs attention.",
      };
    case "APPLICATION_STATUS_UPDATE":
      return { title: str("title") || "Status update", body: str("body") || "Open CitizenDesk for details." };
    default:
      return { title: "CitizenDesk update", body: str("body") || notificationType };
  }
}

export function provisionalInboxHref(input: {
  sourceKind: string;
  sourceId: string;
  notificationType: string;
  payload?: Record<string, unknown>;
}): string {
  const id = sourceEntityId(input.sourceId);
  const payload = input.payload ?? {};
  const formSlug =
    typeof payload.form_slug === "string"
      ? payload.form_slug
      : typeof payload.service_name === "string" && /^[a-z0-9-]+$/i.test(payload.service_name)
        ? payload.service_name
        : null;

  switch (input.sourceKind) {
    case "application":
      return formSlug ? `/forms/${formSlug}` : "/forms";
    case "payment":
      return "/fees";
    case "appointment":
      return id ? `/appointments/${id}` : "/appointments";
    case "document":
      return "/documents";
    case "complaint":
      return id ? `/complaints/${id}` : "/complaints";
    case "queue":
      return "/appointments/queue";
    default:
      return "/dashboard";
  }
}

export function pushOpenPath(inAppId: string): string {
  return `/notifications/go/${inAppId}`;
}

export function loginWithReturn(path: string): string {
  if (!isInternalPath(path)) return "/login";
  return `/login?callbackURL=${encodeURIComponent(path)}`;
}

export function safeRedirectPath(raw: string | null | undefined): string {
  if (!raw || !isInternalPath(raw)) return "/dashboard";
  return raw;
}

export type BellListState = {
  open: boolean;
  focusIndex: number;
  itemCount: number;
};

/** Keyboard behaviour for the notification bell panel (ArrowUp/Down, Home/End, Escape, Enter). */
export function bellKeyboardNext(
  state: BellListState,
  key: string,
): BellListState & { activateIndex?: number; close?: boolean } {
  if (!state.open) {
    if (key === "ArrowDown" || key === "Enter" || key === " ") {
      return { ...state, open: true, focusIndex: state.itemCount > 0 ? 0 : -1 };
    }
    return state;
  }
  if (key === "Escape") return { ...state, open: false, focusIndex: -1, close: true };
  if (state.itemCount === 0) return state;
  if (key === "Home") return { ...state, focusIndex: 0 };
  if (key === "End") return { ...state, focusIndex: state.itemCount - 1 };
  if (key === "ArrowDown") {
    return { ...state, focusIndex: Math.min(state.itemCount - 1, Math.max(0, state.focusIndex) + 1) };
  }
  if (key === "ArrowUp") {
    return { ...state, focusIndex: Math.max(0, (state.focusIndex < 0 ? state.itemCount : state.focusIndex) - 1) };
  }
  if (key === "Enter" || key === " ") {
    if (state.focusIndex >= 0) return { ...state, activateIndex: state.focusIndex };
  }
  return state;
}

export function visibleInboxFilter(dueAt: Date, now: Date): boolean {
  return dueAt.getTime() <= now.getTime();
}

export const INBOX_PAGE_SIZE = 20;
export const INBOX_PREVIEW_SIZE = 8;

export function listVisibleForTests(
  rows: { dueAt: Date; readAt: Date | null }[],
  now: Date,
): { visible: number; unread: number } {
  let visible = 0;
  let unread = 0;
  for (const row of rows) {
    if (!visibleInboxFilter(row.dueAt, now)) continue;
    visible += 1;
    if (!row.readAt) unread += 1;
  }
  return { visible, unread };
}
