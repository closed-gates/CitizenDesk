// MODEL: office visits. Every read and write is scoped to the citizen or to the office's department.
import { prisma } from "@/lib/db";
import type { AppointmentStatus } from "@/lib/generated/prisma/client";
import { todayInDhaka } from "./application-workflow";
import {
  addDays,
  applicationAllowsVisit,
  buildVisitDays,
  chooseVisitSlot,
  MAX_VISIT_DAYS,
  STAFF_VISIT_DAYS,
  citizenMayChangeVisit,
  citizenRescheduleBlockedReason,
  citizenRescheduleOutcome,
  closedDatesFrom,
  dayBefore,
  declineReason,
  formatSlotLabel,
  heldSlotOpen,
  openSlots,
  slotsForHours,
  type VisitDay,
} from "./appointment-rules";
import { listOfficesForService } from "./office";
import { parseWeeklyHours, WEEKDAYS, type WeeklyHours } from "./office-rules";

const ACTIVE: AppointmentStatus[] = ["SCHEDULED", "CONFIRMED"];
const VISIBLE: AppointmentStatus[] = ["SCHEDULED", "CONFIRMED", "DECLINED"];
const DEMO_HOLD = "demo-hold";
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const isoDate = (value: Date) => value.toISOString().slice(0, 10);

function queueLocksVisit(row: { visitOn: Date; queueCompletedOn: Date | null; queueTokens: { day: Date; stage: string }[] }) {
  return row.queueCompletedOn?.getTime() === +row.visitOn ||
    row.queueTokens.some(token => +token.day === +row.visitOn && token.stage !== "CANCELLED");
}

const queueState = { select: { day: true, stage: true } } as const;

export type AppointmentSummary = {
  id: string;
  status: AppointmentStatus;
  reschedulePending: boolean;
  citizenRescheduleUsed: boolean;
  service: string;
  office: string;
  department: string;
  when: string;
  date: string;
  slot: string;
  reason: string;
  remind: boolean;
  remindOn: string | null;
  citizen: string | null;
  reserved: boolean;
  upcoming: boolean;
};

function labelWhen(date: string, slot: string) {
  const formatted = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" }).format(asDate(date));
  return `${formatted}, ${formatSlotLabel(slot)}`;
}

function toSummary(row: {
  id: string;
  userId: string;
  status: AppointmentStatus;
  reschedulePending: boolean;
  citizenRescheduleUsed: boolean;
  visitOn: Date;
  slotStart: string;
  reason: string;
  remind: boolean;
  remindOn: Date | null;
  office: { name: string; department: string };
  application: { formSlug: string; serviceName?: string } | null;
  citizenName?: string | null;
}, today: string): AppointmentSummary {
  const date = isoDate(row.visitOn);
  const reserved = row.userId === DEMO_HOLD;
  return {
    id: row.id,
    status: row.status,
    reschedulePending: row.reschedulePending,
    citizenRescheduleUsed: row.citizenRescheduleUsed,
    service: reserved ? "Reserved seat" : (row.application?.serviceName ?? row.application?.formSlug ?? "Office visit"),
    office: row.office.name,
    department: row.office.department,
    when: labelWhen(date, row.slotStart),
    date,
    slot: row.slotStart,
    reason: row.reason,
    remind: row.remind,
    remindOn: row.remindOn ? isoDate(row.remindOn) : null,
    citizen: reserved ? null : (row.citizenName ?? null),
    reserved,
    upcoming: date >= today,
  };
}

const includeVisit = {
  office: { select: { name: true, department: true, weeklyHours: true, holidayClosures: true, closedDates: true, slotCapacity: true } },
  application: { select: { formSlug: true, userId: true, status: true, afterApproval: true } },
} as const;

async function serviceNames(slugs: string[]) {
  if (slugs.length === 0) return new Map<string, string>();
  const rows = await prisma.service.findMany({ where: { slug: { in: slugs } }, select: { slug: true, name: true } });
  return new Map(rows.map((row) => [row.slug, row.name]));
}

async function citizenNames(userIds: string[]) {
  const ids = [...new Set(userIds.filter((id) => id !== DEMO_HOLD))];
  if (ids.length === 0) return new Map<string, string>();
  const rows = await prisma.profile.findMany({ where: { userId: { in: ids } }, select: { userId: true, name: true } });
  return new Map(rows.map((row) => [row.userId, row.name]));
}

export async function listMyAppointments(userId: string) {
  const today = todayInDhaka();
  const rows = await prisma.appointment.findMany({
    where: { userId, status: { in: VISIBLE } },
    orderBy: { visitOn: "asc" },
    include: { office: { select: { name: true, department: true } }, application: { select: { formSlug: true } } },
  });
  const names = await serviceNames(rows.flatMap((row) => (row.application ? [row.application.formSlug] : [])));
  return rows.map((row) => toSummary({
    ...row,
    application: row.application ? { formSlug: row.application.formSlug, serviceName: names.get(row.application.formSlug) } : null,
  }, today));
}

export async function listDepartmentAppointments(department: string | null) {
  const today = todayInDhaka();
  const rows = await prisma.appointment.findMany({
    where: {
      status: { in: VISIBLE },
      userId: { not: DEMO_HOLD },
      AND: [
        department ? { OR: [{ office: { department } }, { application: { department } }] } : {},
        {
          OR: [
            { visitOn: { gte: asDate(today) } },
            { status: { in: ["SCHEDULED", "DECLINED"] }, visitOn: { gte: asDate(addDays(today, -14)) } },
          ],
        },
      ],
    },
    orderBy: [{ visitOn: "asc" }, { slotStart: "asc" }],
    include: { office: { select: { name: true, department: true } }, application: { select: { formSlug: true } } },
  });
  const [services, citizens] = await Promise.all([
    serviceNames(rows.flatMap((row) => (row.application ? [row.application.formSlug] : []))),
    citizenNames(rows.map((row) => row.userId)),
  ]);
  return rows.map((row) => toSummary({
    ...row,
    citizenName: citizens.get(row.userId) ?? null,
    application: row.application ? { formSlug: row.application.formSlug, serviceName: services.get(row.application.formSlug) } : null,
  }, today));
}

export type OfficeVisitCard = {
  id: string;
  service: string;
  office: string;
  when: string;
  status: AppointmentStatus;
  reschedulePending: boolean;
  citizen: string | null;
};

// The visits an employee or admin sees on the dashboard and account profile. Requests come first.
export async function listProfileOfficeVisits(department: string | null): Promise<OfficeVisitCard[]> {
  const rank = (visit: AppointmentSummary) => (visit.reschedulePending || visit.status === "SCHEDULED" ? 0 : visit.status === "CONFIRMED" ? 1 : 2);
  return (await listDepartmentAppointments(department))
    .filter((visit) => !visit.reserved && (visit.status === "SCHEDULED" || visit.reschedulePending || visit.upcoming))
    .sort((a, b) => rank(a) - rank(b) || a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot))
    .slice(0, 8)
    .map((visit) => ({
      id: visit.id,
      service: visit.service,
      office: visit.office,
      when: visit.when,
      status: visit.status,
      reschedulePending: visit.reschedulePending,
      citizen: visit.citizen,
    }));
}

export async function findAppointmentForApplication(applicationId: string) {
  const row = await prisma.appointment.findUnique({
    where: { applicationId },
    select: {
      id: true,
      status: true,
      reschedulePending: true,
      visitOn: true,
      slotStart: true,
      office: { select: { name: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    reschedulePending: row.reschedulePending,
    office: row.office.name,
    when: labelWhen(isoDate(row.visitOn), row.slotStart),
  };
}

function dhakaNowMinutes(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0") % 24;
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

function visitHold(row: {
  userId: string;
  visitOn: Date;
  slotStart: string;
  office: { weeklyHours: unknown; holidayClosures: string; closedDates: unknown };
  application: { userId: string; status: string; afterApproval: string | null } | null;
}) {
  const applicationOk = !!row.application && row.application.userId === row.userId && applicationAllowsVisit(row.application.status);
  if (!applicationOk) return { applicationOk: false, note: "This application is not waiting for an office visit.", canApprove: false };
  const open = heldSlotOpen({
    today: todayInDhaka(),
    nowMinutes: dhakaNowMinutes(),
    date: isoDate(row.visitOn),
    start: row.slotStart,
    weeklyHours: parseWeeklyHours(row.office.weeklyHours),
    closedDates: closedDatesFrom(row.office.closedDates, row.office.holidayClosures),
  });
  return { applicationOk: true, note: open.ok ? null : open.error, canApprove: open.ok };
}

function officeCalendar(
  office: {
    weeklyHours: unknown;
    holidayClosures: string;
    closedDates: unknown;
    slotCapacity: number;
  },
  taken: { date: string; start: string; count: number }[],
  maxDays = MAX_VISIT_DAYS,
) {
  return buildVisitDays({
    today: todayInDhaka(),
    weeklyHours: parseWeeklyHours(office.weeklyHours),
    closedDates: closedDatesFrom(office.closedDates, office.holidayClosures),
    capacity: Math.min(20, Math.max(1, office.slotCapacity || 4)),
    taken,
    maxDays,
  });
}

async function takenSlots(officeId: string, exceptId?: string) {
  const rows = await prisma.appointment.groupBy({
    by: ["visitOn", "slotStart"],
    where: { officeId, status: { in: ACTIVE }, id: exceptId ? { not: exceptId } : undefined, visitOn: { gte: asDate(todayInDhaka()) } },
    _count: true,
  });
  return rows.map((row) => ({ date: isoDate(row.visitOn), start: row.slotStart, count: row._count }));
}

export async function loadOwnedVisit(userId: string, appointmentId: string) {
  const row = await prisma.appointment.findFirst({
    where: { id: appointmentId, userId, status: { in: VISIBLE } },
    include: { ...includeVisit, queueTokens: queueState },
  });
  if (!row?.application || row.application.userId !== userId || !row.applicationId) return null;
  const names = await serviceNames([row.application.formSlug]);
  const hold = visitHold(row);
  const queueLocked = queueLocksVisit(row);
  const canMove = citizenMayChangeVisit({
    reschedulePending: row.reschedulePending,
    citizenRescheduleUsed: row.citizenRescheduleUsed,
    applicationOk: hold.applicationOk,
    queueLocked,
  });
  return {
    id: row.id,
    applicationId: row.applicationId,
    service: names.get(row.application.formSlug) ?? row.application.formSlug,
    officeId: row.officeId,
    office: row.office.name,
    when: labelWhen(isoDate(row.visitOn), row.slotStart),
    date: isoDate(row.visitOn),
    slot: row.slotStart,
    status: row.status,
    reschedulePending: row.reschedulePending,
    citizenRescheduleUsed: row.citizenRescheduleUsed,
    reason: row.reason,
    remind: row.remind,
    note: hold.note,
    moveBlocked: canMove ? null : citizenRescheduleBlockedReason({
      reschedulePending: row.reschedulePending,
      citizenRescheduleUsed: row.citizenRescheduleUsed,
    }),
    canMove,
    days: canMove ? officeCalendar(row.office, await takenSlots(row.officeId, row.id)) : [],
  };
}

export async function loadBookingVisit(userId: string, applicationId: string) {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId, ...VISIT_APPLICATION },
  });
  if (!application?.department) return { ok: false as const, error: "This application is not waiting for an office visit." };
  const existing = await prisma.appointment.findUnique({ where: { applicationId }, select: { id: true } });
  if (existing) return { ok: true as const, existingId: existing.id };
  const service = await prisma.service.findUnique({ where: { slug: application.formSlug }, select: { name: true } });
  const offices = await listOfficesForService(application.formSlug, application.department);
  const choices = await Promise.all(offices.map(async (office) => ({
    id: office.id,
    name: office.name,
    address: office.address,
    days: officeCalendar(office, await takenSlots(office.id)),
  })));
  const bookable = choices.filter((office) => office.days.some((day) => day.slots.some((slot) => !slot.full)));
  if (bookable.length === 0) return { ok: false as const, error: "No office for this service has an open time in the next 60 days." };
  return { ok: true as const, existingId: null, applicationId, service: service?.name ?? application.formSlug, offices: bookable };
}

type Saved = {
  ok: true;
  id: string;
  when: string;
  previous: string | null;
  office: string;
  status: AppointmentStatus;
  email: string;
  unchanged: boolean;
  reopened: boolean;
  reschedulePending: boolean;
  formSlug: string;
};

type WriteFail = "taken" | "gone" | "declined" | "changed" | "application" | "checkedIn" | "rescheduleUsed";

const WRITE_FAIL: Record<WriteFail, string> = {
  checkedIn: "This visit is already checked in or completed. Leave the queue before moving a waiting visit.",
  taken: "That time was just taken. Choose another one.",
  gone: "This visit can no longer be moved.",
  declined: "The office declined this visit. Request another time from the appointment page.",
  changed: "This visit changed while you were saving it. Reload the page and try again.",
  application: "This application is not waiting for an office visit.",
  rescheduleUsed: "You have already used your one reschedule request for this visit. Ask the office if you need another time.",
};

function keepStatus(row: AppointmentStatus, requested: AppointmentStatus, base: AppointmentStatus, reschedulePending: boolean): AppointmentStatus | "declined" | "changed" {
  if (base === "DECLINED") return row === "DECLINED" ? "SCHEDULED" : "changed";
  if (row === "DECLINED") return "declined";
  if (reschedulePending && (row === "SCHEDULED" || row === "CONFIRMED")) return "SCHEDULED";
  if (requested === "CONFIRMED") return row === "SCHEDULED" || row === "CONFIRMED" ? "CONFIRMED" : "changed";
  if (row === "CONFIRMED") return "CONFIRMED";
  if (row === "SCHEDULED") return "SCHEDULED";
  return "changed";
}

async function citizenEmail(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { email: true } });
  return profile?.email ?? "";
}

async function writeVisit(input: {
  userId: string;
  applicationId: string;
  officeId: string;
  date: string;
  start: string;
  reason: string;
  remind: boolean;
  status: AppointmentStatus;
  baseStatus?: AppointmentStatus;
  citizen?: boolean;
  appointmentId?: string;
}): Promise<Saved | { ok: false; error: string }> {
  const office = await prisma.office.findUnique({
    where: { id: input.officeId },
    select: { id: true, name: true, department: true, weeklyHours: true, holidayClosures: true, closedDates: true, slotCapacity: true },
  });
  if (!office) return { ok: false, error: "That office is no longer listed." };
  const application = await prisma.application.findFirst({
    where: { id: input.applicationId, userId: input.userId, status: { in: ["SUBMITTED", "APPROVED"] } },
    select: { formSlug: true },
  });
  if (!application) return { ok: false, error: WRITE_FAIL.application };
  const days = officeCalendar(
    office,
    await takenSlots(office.id, input.appointmentId),
    input.citizen ? MAX_VISIT_DAYS : STAFF_VISIT_DAYS,
  );
  const current = input.appointmentId
    ? await prisma.appointment.findFirst({
      where: { id: input.appointmentId, userId: input.userId },
      select: {
        visitOn: true,
        slotStart: true,
        status: true,
        reschedulePending: true,
        citizenRescheduleUsed: true,
        reason: true,
        remind: true,
        queueCompletedOn: true,
        queueTokens: queueState,
      },
    })
    : null;
  if (input.citizen && current) {
    const blocked = citizenRescheduleBlockedReason({
      reschedulePending: current.reschedulePending,
      citizenRescheduleUsed: current.citizenRescheduleUsed,
    });
    if (blocked) return { ok: false, error: blocked };
  }
  const chosen = chooseVisitSlot(
    days,
    input.date,
    input.start,
    current && current.status !== "DECLINED" ? { date: isoDate(current.visitOn), start: current.slotStart } : null,
    input.reason,
  );
  if (!chosen.ok) return chosen;
  if (chosen.unchanged && current && current.reason === chosen.data.reason && current.remind === input.remind) {
    return { ok: false, error: "That is already the time for this visit. Choose another day, or change the reminder or the note." };
  }
  const outcome = input.citizen && current
    ? citizenRescheduleOutcome({ status: current.status, reschedulePending: current.reschedulePending, timeChanged: !chosen.unchanged })
    : { status: input.status, reschedulePending: false };
  const markCitizenRescheduleUsed = Boolean(input.citizen && outcome.reschedulePending);
  const capacity = Math.min(20, Math.max(1, office.slotCapacity || 4));

  const saved = await prisma.$transaction(async (tx): Promise<{ id: string; status: AppointmentStatus } | WriteFail> => {
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${office.id} FOR UPDATE`;
    const stillWaiting = await tx.application.findFirst({
      where: { id: input.applicationId, userId: input.userId, status: { in: ["SUBMITTED", "APPROVED"] } },
      select: { id: true },
    });
    if (!stillWaiting) return "application";
    const stillTaken = await tx.appointment.count({
      where: {
        officeId: office.id,
        visitOn: asDate(chosen.data.date),
        slotStart: chosen.data.start,
        status: { in: ACTIVE },
        id: input.appointmentId ? { not: input.appointmentId } : undefined,
      },
    });
    if (!chosen.unchanged && stillTaken >= capacity) return "taken";
    const remindOn = input.remind ? asDate(dayBefore(chosen.data.date)) : null;
    if (input.appointmentId) {
      const owned = await tx.appointment.findFirst({
        where: { id: input.appointmentId, userId: input.userId },
        select: {
          id: true,
          status: true,
          applicationId: true,
          visitOn: true,
          reschedulePending: true,
          citizenRescheduleUsed: true,
          queueCompletedOn: true,
          queueTokens: queueState,
        },
      });
      if (!owned || owned.applicationId !== input.applicationId || !input.baseStatus) return "gone";
      if (queueLocksVisit(owned)) return "checkedIn";
      if (input.citizen && (owned.reschedulePending || owned.citizenRescheduleUsed)) return "rescheduleUsed";
      const status = keepStatus(owned.status, outcome.status, input.baseStatus, outcome.reschedulePending);
      if (status === "declined" || status === "changed") return status;
      await tx.appointment.update({
        where: { id: owned.id },
        data: {
          officeId: office.id,
          visitOn: asDate(chosen.data.date),
          slotStart: chosen.data.start,
          reason: chosen.data.reason,
          remind: input.remind,
          remindOn,
          status,
          reschedulePending: outcome.reschedulePending,
          ...(markCitizenRescheduleUsed ? { citizenRescheduleUsed: true } : {}),
        },
      });
      await tx.application.update({ where: { id: input.applicationId }, data: { visitDate: asDate(chosen.data.date) } });
      return { id: owned.id, status };
    }
    const created = await tx.appointment.create({
      data: {
        userId: input.userId,
        applicationId: input.applicationId,
        officeId: office.id,
        visitOn: asDate(chosen.data.date),
        slotStart: chosen.data.start,
        reason: chosen.data.reason,
        remind: input.remind,
        remindOn,
        status: "SCHEDULED",
        reschedulePending: false,
      },
    });
    await tx.application.update({ where: { id: input.applicationId }, data: { visitDate: asDate(chosen.data.date) } });
    return { id: created.id, status: "SCHEDULED" };
  });
  if (typeof saved === "string") return { ok: false, error: WRITE_FAIL[saved] };
  return {
    ok: true,
    id: saved.id,
    office: office.name,
    when: labelWhen(chosen.data.date, chosen.data.start),
    previous: current ? labelWhen(isoDate(current.visitOn), current.slotStart) : null,
    status: saved.status,
    email: await citizenEmail(input.userId),
    unchanged: chosen.unchanged,
    reopened: input.baseStatus === "DECLINED",
    reschedulePending: outcome.reschedulePending,
    formSlug: application.formSlug,
  };
}

const VISIT_APPLICATION = {
  OR: [{ status: "SUBMITTED" as const }, { status: "APPROVED" as const, afterApproval: "OFFICE_VISIT" as const }],
};

// Reserves the earliest open seat so the citizen can bring the original documents.
// An upcoming visit is kept. A declined or past visit is moved to a new time.
export async function scheduleDocumentVisit(userId: string, applicationId: string) {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId, status: { in: ["SUBMITTED", "APPROVED"] } },
    select: { id: true, formSlug: true, department: true },
  });
  if (!application?.department) return { ok: false as const, error: "This form is not waiting for a document visit." };

  const existing = await prisma.appointment.findUnique({
    where: { applicationId },
    select: { id: true, status: true, visitOn: true, slotStart: true, office: { select: { name: true } } },
  });
  const today = todayInDhaka();
  if (existing && (existing.status === "SCHEDULED" || existing.status === "CONFIRMED") && isoDate(existing.visitOn) >= today) {
    await prisma.application.update({ where: { id: applicationId }, data: { visitDate: existing.visitOn } });
    return {
      ok: true as const,
      id: existing.id,
      office: existing.office.name,
      when: labelWhen(isoDate(existing.visitOn), existing.slotStart),
    };
  }

  const offices = await listOfficesForService(application.formSlug, application.department);
  let choice: { officeId: string; name: string; slots: { date: string; start: string }[] } | null = null;
  for (const office of offices) {
    const slots = openSlots(officeCalendar(office, await takenSlots(office.id, existing?.id)));
    const first = slots[0];
    const current = choice?.slots[0];
    if (!first) continue;
    if (!current || first.date < current.date || (first.date === current.date && first.start < current.start)) {
      choice = { officeId: office.id, name: office.name, slots };
    }
  }
  if (!choice) return { ok: false as const, error: "No office for this service has an open time in the next 60 days." };
  const selected = choice;

  const capacityOffice = offices.find((office) => office.id === selected.officeId);
  const capacity = Math.min(20, Math.max(1, capacityOffice?.slotCapacity || 4));
  const saved = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${selected.officeId} FOR UPDATE`;
    const stillOpen = await tx.application.findFirst({
      where: { id: applicationId, userId, status: { in: ["SUBMITTED", "APPROVED"] } },
      select: { id: true },
    });
    if (!stillOpen) return null;
    let taken: { date: string; start: string } | null = null;
    for (const slot of selected.slots) {
      const used = await tx.appointment.count({
        where: {
          officeId: selected.officeId,
          visitOn: asDate(slot.date),
          slotStart: slot.start,
          status: { in: ACTIVE },
          id: existing ? { not: existing.id } : undefined,
        },
      });
      if (used < capacity) {
        taken = slot;
        break;
      }
    }
    if (!taken) return null;
    const remindOn = asDate(dayBefore(taken.date));
    const data = {
      officeId: selected.officeId,
      visitOn: asDate(taken.date),
      slotStart: taken.start,
      status: "SCHEDULED" as const,
      reschedulePending: false,
      reason: "",
      remind: true,
      remindOn,
    };
    const row = existing
      ? await tx.appointment.update({ where: { id: existing.id }, data })
      : await tx.appointment.create({ data: { ...data, userId, applicationId } });
    await tx.application.update({ where: { id: applicationId }, data: { visitDate: asDate(taken.date) } });
    return { id: row.id, date: taken.date, start: taken.start };
  });
  if (!saved) return { ok: false as const, error: "That time was just taken. Choose another one from Appointments." };
  return { ok: true as const, id: saved.id, office: selected.name, when: labelWhen(saved.date, saved.start) };
}

// Frees the seat when the application is not approved. The citizen gets a new time if they submit again.
export async function releaseDocumentVisit(applicationId: string, department: string) {
  const current = await prisma.appointment.findUnique({
    where: { applicationId, office: { department } },
    select: { id: true, status: true, officeId: true, visitOn: true, userId: true },
  });
  if (!current || current.status === "DECLINED") return;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${current.officeId} FOR UPDATE`;
    const { count } = await tx.appointment.updateMany({
      where: { id: current.id, status: { in: ACTIVE } },
      data: {
        status: "DECLINED",
        reason: "The application was not approved, so this visit is no longer needed.",
        reschedulePending: false,
      },
    });
    if (count !== 1) return;
    await tx.application.update({ where: { id: applicationId }, data: { visitDate: null } });
    const token = await tx.queueToken.findFirst({ where: { appointmentId: current.id, office: { department }, day: current.visitOn, stage: { in: ["WAITING", "CALLED", "IN_SERVICE"] } } });
    if (!token) return;
    await tx.queueToken.update({ where: { id: token.id, office: { department } }, data: { stage: "CANCELLED", desk: null, events: { create: { stage: "CANCELLED" } } } });
    return tx.profile.findUnique({ where: { userId: current.userId }, select: { email: true } });
  });
}

export async function bookAppointment(userId: string, applicationId: string, officeId: string, date: string, start: string, remind: boolean) {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId, ...VISIT_APPLICATION },
    select: { id: true, department: true },
  });
  if (!application) return { ok: false as const, error: "This application is not waiting for an office visit." };
  const office = await prisma.office.findFirst({ where: { id: officeId, department: application.department ?? "" }, select: { id: true } });
  if (!office) return { ok: false as const, error: "Choose an office that handles this service." };
  const existing = await prisma.appointment.findUnique({ where: { applicationId }, select: { id: true } });
  if (existing) return { ok: false as const, error: "This visit is already booked. Reschedule it instead." };
  try {
    return await writeVisit({ userId, applicationId, officeId, date, start, reason: "", remind, status: "SCHEDULED" });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return { ok: false as const, error: "This visit is already booked. Reschedule it instead." };
    }
    throw error;
  }
}

export async function rescheduleAppointment(userId: string, appointmentId: string, date: string, start: string, reason: string, remind: boolean) {
  const current = await prisma.appointment.findFirst({
    where: { id: appointmentId, userId, status: { in: VISIBLE }, applicationId: { not: null } },
    select: {
      id: true,
      applicationId: true,
      officeId: true,
      status: true,
      reschedulePending: true,
      citizenRescheduleUsed: true,
    },
  });
  if (!current?.applicationId) return { ok: false as const, error: "This visit can no longer be moved." };
  const blocked = citizenRescheduleBlockedReason({
    reschedulePending: current.reschedulePending,
    citizenRescheduleUsed: current.citizenRescheduleUsed,
  });
  if (blocked) return { ok: false as const, error: blocked };
  return writeVisit({
    userId,
    applicationId: current.applicationId,
    officeId: current.officeId,
    date,
    start,
    reason,
    remind,
    status: current.status,
    baseStatus: current.status,
    citizen: true,
    appointmentId: current.id,
  });
}

function departmentWhere(scope: string | null) {
  return scope === null ? {} : { office: { department: scope } };
}

export async function loadManagedVisit(appointmentId: string, scope: string | null) {
  const row = await prisma.appointment.findFirst({
    where: { id: appointmentId, userId: { not: DEMO_HOLD }, ...departmentWhere(scope) },
    include: { ...includeVisit, queueTokens: queueState },
  });
  if (!row?.application || !row.applicationId) return null;
  const [names, citizens] = await Promise.all([serviceNames([row.application.formSlug]), citizenNames([row.userId])]);
  const hold = visitHold(row);
  return {
    id: row.id,
    applicationId: row.applicationId,
    service: names.get(row.application.formSlug) ?? row.application.formSlug,
    officeId: row.officeId,
    office: row.office.name,
    department: row.office.department,
    citizen: citizens.get(row.userId) ?? "Citizen",
    when: labelWhen(isoDate(row.visitOn), row.slotStart),
    date: isoDate(row.visitOn),
    slot: row.slotStart,
    status: row.status,
    reschedulePending: row.reschedulePending,
    reason: row.reason,
    remind: row.remind,
    note: hold.note,
    canApprove: row.status === "SCHEDULED" && hold.canApprove,
    queueLocked: queueLocksVisit(row),
    // Calendar only while the visit still needs a decision; confirmed visits stay locked.
    canMove: hold.applicationOk && row.status === "SCHEDULED" && !queueLocksVisit(row),
    days:
      hold.applicationOk && row.status === "SCHEDULED"
        ? officeCalendar(row.office, await takenSlots(row.officeId, row.id), STAFF_VISIT_DAYS)
        : [],
  };
}

export async function approveAppointment(appointmentId: string, scope: string | null) {
  const current = await prisma.appointment.findFirst({
    where: { id: appointmentId, status: "SCHEDULED", userId: { not: DEMO_HOLD }, applicationId: { not: null }, ...departmentWhere(scope) },
    include: { office: { select: { id: true, name: true, weeklyHours: true, holidayClosures: true, closedDates: true } }, application: { select: { userId: true, status: true, afterApproval: true, formSlug: true } } },
  });
  if (!current?.applicationId || !current.application) return { ok: false as const, error: "This request is no longer waiting for approval." };
  const saved = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${current.office.id} FOR UPDATE`;
    const hold = visitHold({ ...current, office: current.office, application: current.application });
    if (!hold.canApprove) return hold.note ?? "This request is no longer waiting for approval.";
    const { count } = await tx.appointment.updateMany({
      where: { id: current.id, status: "SCHEDULED" },
      data: { status: "CONFIRMED", reschedulePending: false },
    });
    return count === 1 ? "ok" : "This request is no longer waiting for approval.";
  });
  if (saved !== "ok") return { ok: false as const, error: saved };
  return {
    ok: true as const,
    email: await citizenEmail(current.userId),
    office: current.office.name,
    when: labelWhen(isoDate(current.visitOn), current.slotStart),
    formSlug: current.application.formSlug,
  };
}

export async function declineAppointment(appointmentId: string, scope: string | null, rawReason: string) {
  const reason = declineReason(rawReason);
  if (!reason.ok) return reason;
  // Only scheduled requests can be declined; a confirmed visit stays confirmed.
  const current = await prisma.appointment.findFirst({
    where: { id: appointmentId, status: "SCHEDULED", userId: { not: DEMO_HOLD }, applicationId: { not: null }, ...departmentWhere(scope) },
    include: { office: { select: { id: true, name: true } }, application: { select: { formSlug: true } } },
  });
  if (!current?.applicationId) return { ok: false as const, error: "This visit can no longer be declined." };
  const declined = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${current.office.id} FOR UPDATE`;
    const { count } = await tx.appointment.updateMany({
      where: { id: current.id, ...departmentWhere(scope), status: "SCHEDULED",
        OR: [{ queueCompletedOn: null }, { queueCompletedOn: { not: current.visitOn } }],
        queueTokens: { none: { day: current.visitOn, stage: { not: "CANCELLED" } } } },
      data: { status: "DECLINED", reason: reason.data, reschedulePending: false },
    });
    if (count !== 1) return false;
    await tx.application.update({ where: { id: current.applicationId! }, data: { visitDate: null } });
    return true;
  });
  if (!declined) return { ok: false as const, error: "This visit can no longer be declined." };
  return {
    ok: true as const,
    email: await citizenEmail(current.userId),
    office: current.office.name,
    when: labelWhen(isoDate(current.visitOn), current.slotStart),
    reason: reason.data,
    formSlug: current.application?.formSlug,
  };
}

export async function rescheduleForDepartment(scope: string | null, appointmentId: string, date: string, start: string, reason: string, remind: boolean) {
  const current = await prisma.appointment.findFirst({
    where: { id: appointmentId, status: "SCHEDULED", userId: { not: DEMO_HOLD }, applicationId: { not: null }, ...departmentWhere(scope) },
    select: { id: true, userId: true, applicationId: true, officeId: true, status: true },
  });
  if (!current?.applicationId) {
    return { ok: false as const, error: "This visit is already confirmed. The calendar is closed for further changes." };
  }
  return writeVisit({
    userId: current.userId,
    applicationId: current.applicationId,
    officeId: current.officeId,
    date,
    start,
    reason,
    remind,
    status: "CONFIRMED",
    baseStatus: current.status,
    appointmentId: current.id,
  });
}

export async function createDemoVisit(userId: string) {
  const today = todayInDhaka();
  const existing = await prisma.appointment.findFirst({
    where: { userId, status: { in: ACTIVE }, visitOn: { gte: asDate(today) } },
    select: { id: true },
  });
  if (existing) return { ok: true as const, id: existing.id };

  const offices = await prisma.office.findMany();
  const office = offices.find((row) => WEEKDAYS.some(([key]) => slotsForHours((row.weeklyHours as WeeklyHours)[key]).length > 0));
  if (!office) return { ok: false as const, error: "No office has opening hours yet. Set them under Offices, for example 9:00 AM - 4:00 PM." };

  const services = await prisma.service.findMany({
    where: { archived: false, form: { is: { department: office.department } } },
    select: { slug: true },
  });
  const usable = services.filter((service) => office.handlesDepartmentServices || (Array.isArray(office.serviceSlugs) && office.serviceSlugs.includes(service.slug)));
  if (usable.length === 0) return { ok: false as const, error: "No published service is linked to an office with opening hours." };

  const mine = await prisma.application.findMany({ where: { userId, formSlug: { in: usable.map((service) => service.slug) } } });
  const booked = new Set((await prisma.appointment.findMany({
    where: { applicationId: { in: mine.map((row) => row.id) } },
    select: { applicationId: true },
  })).map((row) => row.applicationId));
  let application = mine.find((row) => row.status === "APPROVED" && row.afterApproval === "OFFICE_VISIT" && !booked.has(row.id));
  if (!application) {
    const free = usable.find((service) => !mine.some((row) => row.formSlug === service.slug));
    if (!free) return { ok: false as const, error: "Open an approved application that still needs an office visit, then choose a time there." };
    application = await prisma.application.create({
      data: {
        userId,
        formSlug: free.slug,
        values: {},
        status: "APPROVED",
        department: office.department,
        afterApproval: "OFFICE_VISIT",
        approvalNote: "Demo visit so you can try rescheduling.",
      },
    });
  }

  const days = officeCalendar(office, await takenSlots(office.id));
  const day = days.find((item) => item.slots.filter((slot) => !slot.full).length >= 2) ?? days.find((item) => item.slots.some((slot) => !slot.full));
  const open = day?.slots.filter((slot) => !slot.full) ?? [];
  if (!day || open.length === 0) return { ok: false as const, error: "That office has no open time in the next 60 days." };

  const capacity = Math.min(20, Math.max(1, office.slotCapacity || 4));
  const created = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${office.id} FOR UPDATE`;
    const already = await tx.appointment.findFirst({
      where: { userId, status: { in: ACTIVE }, visitOn: { gte: asDate(today) } },
      select: { id: true },
    });
    if (already) return { id: already.id };
    const used = await tx.appointment.count({
      where: { officeId: office.id, visitOn: asDate(day.date), slotStart: open[0].start, status: { in: ACTIVE } },
    });
    if (used >= capacity) return null;
    const visit = await tx.appointment.create({
      data: {
        userId,
        applicationId: application.id,
        officeId: office.id,
        visitOn: asDate(day.date),
        slotStart: open[0].start,
        status: "SCHEDULED",
        remind: true,
        remindOn: asDate(dayBefore(day.date)),
      },
    });
    await tx.application.update({
      where: { id: application.id },
      data: { visitDate: asDate(day.date), status: "APPROVED", afterApproval: "OFFICE_VISIT", department: office.department },
    });
    if (open[1]) {
      const others = await tx.appointment.count({
        where: { officeId: office.id, visitOn: asDate(day.date), slotStart: open[1].start, status: { in: ACTIVE }, userId: { not: DEMO_HOLD } },
      });
      await tx.appointment.deleteMany({ where: { userId: DEMO_HOLD, officeId: office.id, visitOn: asDate(day.date), slotStart: open[1].start } });
      for (let seat = 0; seat < Math.max(0, capacity - others); seat += 1) {
        await tx.appointment.create({
          data: { userId: DEMO_HOLD, officeId: office.id, visitOn: asDate(day.date), slotStart: open[1].start, status: "CONFIRMED" },
        });
      }
    }
    return { id: visit.id };
  });
  if (!created) return { ok: false as const, error: "That time was just taken. Try the demo again." };
  return { ok: true as const, id: created.id };
}

/** Fields needed after a visit write to enqueue confirm / reminder emails. */
export async function appointmentNotifyFields(appointmentId: string) {
  const row = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      userId: true,
      visitOn: true,
      slotStart: true,
      status: true,
      remind: true,
      office: { select: { name: true } },
      application: { select: { formSlug: true } },
    },
  });
  if (!row) return null;
  const names = await serviceNames(row.application ? [row.application.formSlug] : []);
  return {
    appointmentId: row.id,
    userId: row.userId,
    visitOn: isoDate(row.visitOn),
    slotStart: row.slotStart,
    status: row.status,
    remind: row.remind,
    officeName: row.office.name,
    serviceName: row.application
      ? (names.get(row.application.formSlug) ?? row.application.formSlug)
      : "Office visit",
  };
}

export type { VisitDay };
