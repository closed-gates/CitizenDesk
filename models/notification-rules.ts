// MODEL: pure notification routing and scheduling. No Prisma, no Resend — npm test runs this directly.

export type Channel = "EMAIL" | "PUSH";

export type EmailNotificationType =
  | "FORM_ACCEPTED"
  | "PAYMENT_SUCCESSFUL"
  | "APPOINTMENT_CONFIRMED"
  | "APPOINTMENT_RESCHEDULED"
  | "APPOINTMENT_CANCELLED"
  | "APPOINTMENT_REMINDER_24H"
  | "APPOINTMENT_REMINDER_2H"
  | "DOCUMENT_EXPIRY_FALLBACK";

export type PushNotificationType =
  | EmailNotificationType
  | "APPLICATION_SUBMITTED"
  | "APPLICATION_STATUS_UPDATE"
  | "PAYMENT_PENDING"
  | "PAYMENT_FAILED"
  | "MISSING_INFORMATION"
  | "DOCUMENT_EXPIRY";

export type NotificationType = PushNotificationType;

export type DocumentKind = "VEHICLE_FITNESS" | "TRADE_LICENCE" | "PASSPORT" | "CUSTOM";

/** Central routing: which channel may carry each event. */
export const ROUTING: Record<NotificationType, readonly Channel[]> = {
  FORM_ACCEPTED: ["EMAIL"],
  PAYMENT_SUCCESSFUL: ["EMAIL"],
  APPOINTMENT_CONFIRMED: ["EMAIL"],
  APPOINTMENT_RESCHEDULED: ["EMAIL"],
  APPOINTMENT_CANCELLED: ["EMAIL"],
  APPOINTMENT_REMINDER_24H: ["EMAIL"],
  APPOINTMENT_REMINDER_2H: ["EMAIL"],
  DOCUMENT_EXPIRY_FALLBACK: ["EMAIL"],
  APPLICATION_SUBMITTED: ["PUSH"],
  APPLICATION_STATUS_UPDATE: ["PUSH"],
  PAYMENT_PENDING: ["PUSH"],
  PAYMENT_FAILED: ["PUSH"],
  MISSING_INFORMATION: ["PUSH"],
  DOCUMENT_EXPIRY: ["PUSH"],
};

export function channelsFor(type: NotificationType): readonly Channel[] {
  return ROUTING[type];
}

export function allowsChannel(type: NotificationType, channel: Channel): boolean {
  return ROUTING[type].includes(channel);
}

/** Days relative to expiry (negative = before). */
export function expiryOffsets(kind: DocumentKind): readonly number[] {
  const common = [-30, -7, -1, 0, 1, 7] as const;
  if (kind === "PASSPORT") return [-270, -180, ...common];
  return common;
}

export type Clock = { now(): Date };

export const systemClock: Clock = { now: () => new Date() };

/** YYYY-MM-DD in a timezone. */
export function calendarDateInZone(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    instant,
  );
}

export function parseIsoDate(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const d = new Date(`${day}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day ? null : d;
}

export function addUtcDays(day: string, days: number): string | null {
  const base = parseIsoDate(day);
  if (!base) return null;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function validateDocumentDates(issueOn: string, expiryOn: string): string | null {
  const issue = parseIsoDate(issueOn);
  const expiry = parseIsoDate(expiryOn);
  if (!issue) return "Issue date must be a real calendar day (YYYY-MM-DD).";
  if (!expiry) return "Expiry date must be a real calendar day (YYYY-MM-DD).";
  if (expiry.getTime() < issue.getTime()) return "Expiry date cannot be before the issue date.";
  return null;
}

export function expiryReminderDueAt(
  expiryOn: string,
  offsetDays: number,
  timeZone: string,
  sendHour: number,
): Date | null {
  const day = addUtcDays(expiryOn, offsetDays);
  if (!day) return null;
  const hour = Math.min(23, Math.max(0, Math.trunc(sendHour)));
  // Interpret local wall time in the user's zone as an absolute instant via offset probe.
  return zonedWallTimeToUtc(day, hour, 0, timeZone);
}

/** Approximate conversion: pick the UTC instant whose local parts match day+hour in zone. */
export function zonedWallTimeToUtc(day: string, hour: number, minute: number, timeZone: string): Date | null {
  if (!parseIsoDate(day)) return null;
  const guess = new Date(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000Z`);
  for (let i = 0; i < 4; i++) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(guess);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const local = `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
    const want = `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    if (local === want) return guess;
    const localAsUtc = Date.parse(`${local}:00.000Z`);
    const wantAsUtc = Date.parse(`${want}:00.000Z`);
    if (Number.isNaN(localAsUtc) || Number.isNaN(wantAsUtc)) return null;
    guess.setTime(guess.getTime() + (wantAsUtc - localAsUtc));
  }
  return guess;
}

export function appointmentInstant(visitOn: string, slotStart: string, timeZone: string): Date | null {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slotStart)) return null;
  const [h, m] = slotStart.split(":").map(Number) as [number, number];
  return zonedWallTimeToUtc(visitOn, h, m, timeZone);
}

export function appointmentReminderDue(
  visitOn: string,
  slotStart: string,
  hoursBefore: 24 | 2,
  timeZone: string,
  confirmedAt: Date,
): Date | null {
  const visit = appointmentInstant(visitOn, slotStart, timeZone);
  if (!visit) return null;
  const due = new Date(visit.getTime() - hoursBefore * 3_600_000);
  // If confirmed after the reminder moment, skip (already past).
  if (confirmedAt.getTime() > due.getTime()) return null;
  return due;
}

export function inQuietHours(
  instant: Date,
  timeZone: string,
  quietStartMinute: number | null,
  quietEndMinute: number | null,
): boolean {
  if (quietStartMinute === null || quietEndMinute === null) return false;
  if (quietStartMinute === quietEndMinute) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const now = hour * 60 + minute;
  if (quietStartMinute < quietEndMinute) return now >= quietStartMinute && now < quietEndMinute;
  // Spans midnight.
  return now >= quietStartMinute || now < quietEndMinute;
}

/** Quiet hours only affect DOCUMENT_EXPIRY push digests — never event emails or appointment reminders. */
export function quietHoursDelayChannel(type: NotificationType, channel: Channel): boolean {
  return type === "DOCUMENT_EXPIRY" && channel === "PUSH";
}

export function shouldSkipForQuietHours(
  type: NotificationType,
  channel: Channel,
  instant: Date,
  timeZone: string,
  quietStartMinute: number | null,
  quietEndMinute: number | null,
): boolean {
  if (!quietHoursDelayChannel(type, channel)) return false;
  return inQuietHours(instant, timeZone, quietStartMinute, quietEndMinute);
}

export function uniqueNotificationKey(input: {
  sourceKind: string;
  sourceId: string;
  notificationType: string;
  dueAtIso: string;
  channel: Channel;
  recipientKey: string;
}): string {
  return [
    input.sourceKind,
    input.sourceId,
    input.notificationType,
    input.dueAtIso,
    input.channel,
    input.recipientKey,
  ].join("|");
}

export function maskReference(raw: string): string {
  const cleaned = raw.replace(/\s+/g, "").trim();
  if (cleaned.length <= 4) return "••••";
  return `${"•".repeat(Math.min(8, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

export function hashReference(raw: string): string {
  // Deterministic non-crypto fingerprint for uniqueness in tests and DB without storing raw.
  let h = 2166136261;
  const s = raw.trim().toUpperCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function nextBackoffSeconds(attempts: number): number {
  const caps = [60, 300, 900, 3600, 10_800];
  return caps[Math.min(attempts, caps.length - 1)]!;
}

export function isRetryableProviderStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

export function isPermanentProviderStatus(status: number): boolean {
  return status === 400 || status === 401 || status === 403 || status === 404 || status === 410 || status === 422;
}

/** After downtime: drop reminders whose due time is for a visit already started, or expiry digests older than the window. */
export function isStaleReminder(input: {
  type: NotificationType;
  dueAt: Date;
  now: Date;
  visitAt?: Date | null;
}): boolean {
  if (input.type === "APPOINTMENT_REMINDER_24H" || input.type === "APPOINTMENT_REMINDER_2H") {
    if (input.visitAt && input.now.getTime() >= input.visitAt.getTime()) return true;
    if (input.dueAt.getTime() < input.now.getTime() - 30 * 60_000) return true; // >30m late → skip
  }
  if (input.type === "DOCUMENT_EXPIRY" || input.type === "DOCUMENT_EXPIRY_FALLBACK") {
    if (input.dueAt.getTime() < input.now.getTime() - 12 * 3_600_000) return true; // >12h late
  }
  return false;
}

export function claimBatchSize(dueCount: number): number {
  return Math.min(100, Math.max(1, dueCount));
}
