// MODEL: which office times a citizen can book or move to. Import-free so `npm test` runs it directly.
import type { WeeklyHours } from "./office-rules.ts";

export const SLOT_MINUTES = 30;
export const MAX_VISIT_DAYS = 60;
/** Staff may assign a visit anywhere in the next calendar year. */
export const STAFF_VISIT_DAYS = 365;

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export type SlotChoice = { start: string; label: string; full: boolean };
export type VisitDay = { date: string; closed: boolean; slots: SlotChoice[] };

export function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dayBefore(iso: string) {
  return addDays(iso, -1);
}

export function weekdayKey(iso: string) {
  return WEEKDAY_KEYS[new Date(`${iso}T00:00:00Z`).getUTCDay()];
}

// "9:00 AM - 4:00 PM" and "09:00-16:00". Closed, blank, or unreadable text has no slots.
export function slotsForHours(text: string | undefined, step = SLOT_MINUTES) {
  if (!text?.trim()) return [];
  const parts = text.split(/\s*(?:-|–|—|\bto\b)\s*/i).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return [];
  const start = parseClock(parts[0]);
  const end = parseClock(parts[1]);
  if (start === null || end === null || end - start < step) return [];
  const slots: string[] = [];
  for (let minute = start; minute + step <= end; minute += step) slots.push(clockLabel(minute).start);
  return slots;
}

export function formatSlotLabel(start: string) {
  const [hourText, minuteText] = start.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minuteText} ${suffix}`;
}

export function closedDatesFrom(stored: unknown, holidayNote: string) {
  const listed = Array.isArray(stored) ? stored : [];
  const noted = holidayNote.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  return [...new Set([...listed, ...noted].filter((value): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)))].slice(0, 60);
}

// The first seat that is still free, in calendar order. Null when every offered time is full or closed.
export function earliestOpenSlot(days: VisitDay[]) {
  for (const day of days) {
    const slot = day.slots.find((item) => !item.full);
    if (slot) return { date: day.date, start: slot.start };
  }
  return null;
}

export function openSlots(days: VisitDay[], limit = 12) {
  const slots: { date: string; start: string }[] = [];
  for (const day of days) {
    for (const slot of day.slots) {
      if (slot.full) continue;
      slots.push({ date: day.date, start: slot.start });
      if (slots.length === limit) return slots;
    }
  }
  return slots;
}

// A submitted or approved application can hold a visit to bring the original documents.
export function applicationAllowsVisit(status: string) {
  return status === "SUBMITTED" || status === "APPROVED";
}

export function buildVisitDays(input: {
  today: string;
  weeklyHours: WeeklyHours;
  closedDates: string[];
  capacity: number;
  taken: { date: string; start: string; count: number }[];
  maxDays?: number;
}): VisitDay[] {
  const horizon = input.maxDays ?? MAX_VISIT_DAYS;
  const taken = new Map(input.taken.map((row) => [`${row.date} ${row.start}`, row.count]));
  const closed = new Set(input.closedDates);
  const days: VisitDay[] = [];
  for (let ahead = 1; ahead <= horizon; ahead += 1) {
    const date = addDays(input.today, ahead);
    const hours = input.weeklyHours[weekdayKey(date)];
    const starts = closed.has(date) ? [] : slotsForHours(hours);
    days.push({
      date,
      closed: starts.length === 0,
      slots: starts.map((start) => ({
        start,
        label: formatSlotLabel(start),
        full: (taken.get(`${date} ${start}`) ?? 0) >= input.capacity,
      })),
    });
  }
  return days;
}

// A visit that is already held may be approved only while that exact time is still open.
export function heldSlotOpen(input: {
  today: string;
  nowMinutes: number;
  date: string;
  start: string;
  weeklyHours: WeeklyHours;
  closedDates: string[];
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^\d{2}:\d{2}$/.test(input.start)) {
    return { ok: false as const, error: "That time is not open. Choose another day." };
  }
  if (input.date < input.today || input.date > addDays(input.today, MAX_VISIT_DAYS)) {
    return { ok: false as const, error: "This time has passed or is outside the 60-day window. Move the visit." };
  }
  if (input.date === input.today) {
    const [hour, minute] = input.start.split(":").map(Number);
    if (hour * 60 + minute <= input.nowMinutes) {
      return { ok: false as const, error: "This time has passed. Move the visit to another open day." };
    }
  }
  const hours = input.weeklyHours[weekdayKey(input.date)];
  if (input.closedDates.includes(input.date) || slotsForHours(hours).length === 0) {
    return { ok: false as const, error: "The office is closed that day. Move the visit." };
  }
  if (!slotsForHours(hours).includes(input.start)) {
    return { ok: false as const, error: "That time is no longer within this office's hours. Move the visit." };
  }
  return { ok: true as const };
}

// Moving an existing visit asks the office to accept the new time. A first booking does not.
export function citizenRescheduleOutcome(input: {
  status: "SCHEDULED" | "CONFIRMED" | "DECLINED";
  reschedulePending: boolean;
  timeChanged: boolean;
}) {
  if (!input.timeChanged) return { status: input.status, reschedulePending: input.reschedulePending };
  return { status: "SCHEDULED" as const, reschedulePending: true };
}

/** Citizens get one reschedule request per visit; while it is pending they cannot change it again. */
export function citizenMayChangeVisit(input: {
  reschedulePending: boolean;
  citizenRescheduleUsed: boolean;
  applicationOk: boolean;
  queueLocked: boolean;
}) {
  if (!input.applicationOk || input.queueLocked) return false;
  if (input.reschedulePending || input.citizenRescheduleUsed) return false;
  return true;
}

export function citizenRescheduleBlockedReason(input: {
  reschedulePending: boolean;
  citizenRescheduleUsed: boolean;
}) {
  if (input.reschedulePending) {
    return "Your reschedule request is waiting for the office. You cannot change it again.";
  }
  if (input.citizenRescheduleUsed) {
    return "You have already used your one reschedule request for this visit. Ask the office if you need another time.";
  }
  return null;
}

export function declineReason(value: string) {
  const reason = value.trim();
  if (reason.length < 10) return { ok: false as const, error: "Say why this visit is declined, in at least 10 characters." };
  if (reason.length > 300) return { ok: false as const, error: "Keep the reason under 300 characters." };
  return { ok: true as const, data: reason };
}

export function chooseVisitSlot(
  days: VisitDay[],
  date: string,
  start: string,
  current: { date: string; start: string } | null,
  reason: string,
) {
  const trimmed = reason.trim().slice(0, 300);
  if (reason.trim().length > 300) return { ok: false as const, error: "Keep the reason under 300 characters." };
  const day = days.find((item) => item.date === date);
  const slot = day?.slots.find((item) => item.start === start);
  if (current && current.date === date && current.start === start) {
    if (!day || day.closed || !slot) return { ok: false as const, error: "That time is not open. Choose another day." };
    return { ok: true as const, data: { date, start, reason: trimmed }, unchanged: true };
  }
  if (!day || day.closed || !slot) return { ok: false as const, error: "That time is not open. Choose another day." };
  if (slot.full) return { ok: false as const, error: "That time was just taken. Choose another one." };
  return { ok: true as const, data: { date, start, reason: trimmed }, unchanged: false };
}

function parseClock(value: string) {
  const match = value.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]m)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  const suffix = match[3]?.toLowerCase();
  if (minute > 59 || hour > 23) return null;
  if (suffix) {
    if (hour < 1 || hour > 12) return null;
    if (suffix === "pm" && hour < 12) hour += 12;
    if (suffix === "am" && hour === 12) hour = 0;
  }
  return hour * 60 + minute;
}

function clockLabel(minute: number) {
  const hour = Math.floor(minute / 60);
  const start = `${String(hour).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  return { start };
}
