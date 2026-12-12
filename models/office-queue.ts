import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { todayInDhaka } from "./application-workflow";
import { appointmentManageScope, canOpenAppointments, isActiveAdmin } from "./roles";
import { mayRequeue, queueForecast, serviceMinutes, stageLabel, type Stage } from "./queue-rules";

type Actor = { userId: string; role: string; status: string; department: string | null };
const today = () => new Date(todayInDhaka() + "T00:00:00Z");
const order = [{ prioritySlot: "asc" }, { queuedAt: "asc" }, { id: "asc" }] satisfies Prisma.QueueTokenOrderByWithRelationInput[];
const metrics = { id: true, stage: true, minutes: true, desk: true, events: {
  orderBy: { id: "asc" }, select: { id: true, at: true, stage: true, desk: true },
} } satisfies Prisma.QueueTokenSelect;
const eligible = { status: "CONFIRMED", reschedulePending: false, applicationId: { not: null } } as const;
const validSlot = (slot: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot);

function officeFilter(actor: Actor) {
  const scope = appointmentManageScope(actor);
  return scope === null ? {} : { department: scope ?? "" };
}

export async function readQueue(actor: Actor, history = false, appointmentId?: string) {
  if (!canOpenAppointments(actor)) throw new Error("Office queue unavailable.");
  const day = today();
  const citizen = actor.role === "CITIZEN";
  const admin = isActiveAdmin(actor);
  const office = citizen ? {} : officeFilter(actor);
  const ownership = citizen ? { userId: actor.userId } : { office };
  const tokens = await prisma.queueToken.findMany({
    where: { office, appointment: ownership, appointmentId, day: history ? undefined : day },
    select: { ...metrics, day: true, officeId: true, appointmentId: true,
      appointment: { select: { userId: true, status: true, reschedulePending: true, visitOn: true } }, office: { select: { name: true } } },
    orderBy: [{ day: "desc" }, ...order],
  });
  const visits = history || (!citizen && !admin) ? [] : await prisma.appointment.findMany({
    where: { ...eligible, ...ownership, visitOn: day, id: appointmentId, OR: [{ queueCompletedOn: null }, { queueCompletedOn: { not: day } }],
      queueTokens: { none: { day } } },
    select: { id: true, userId: true, slotStart: true, officeId: true, office: { select: { name: true } } }, orderBy: { slotStart: "asc" },
  });
  const offices = history ? [] : await prisma.office.findMany({
    where: citizen ? { id: { in: tokens.map(t => t.officeId) } } : office,
    select: { id: true, name: true, queueMinutes: true, queueTokens: { where: { day }, select: metrics, orderBy: order } },
    orderBy: { name: "asc" },
  });
  const names = citizen ? [] : await prisma.profile.findMany({
    where: { userId: { in: [...tokens.map(t => t.appointment.userId), ...visits.map(v => v.userId)] } }, select: { userId: true, name: true },
  });
  const nameById = new Map(names.map(n => [n.userId, n.name]));
  const now = new Date();
  const forecasts = new Map(offices.map(o => [o.id, queueForecast(o.queueTokens, o.queueMinutes, now)]));
  return {
    citizen, admin, history,
    offices: offices.sort((a, b) => Number(!!b.queueTokens.length) - Number(!!a.queueTokens.length))
      .map(o => ({ id: o.id, name: o.name, minutes: o.queueMinutes, typical: forecasts.get(o.id)?.typical })),
    visits: visits.filter(v => validSlot(v.slotStart)).map(v => ({ id: v.id, slot: v.slotStart, office: v.office.name, officeId: v.officeId, name: nameById.get(v.userId) })),
    tokens: tokens.map(t => ({
      id: t.id, date: t.day.toISOString().slice(0,10), stage: t.stage, label: stageLabel[t.stage], desk: t.desk, minutes: t.minutes,
      office: t.office.name, officeId: t.officeId, name: nameById.get(t.appointment.userId), events: t.events,
      service: serviceMinutes(t), wait: forecasts.get(t.officeId)?.waits.get(t.id),
      rejoin: t.stage === "CANCELLED" && +t.day === +day && +t.appointment.visitOn === +day &&
        t.appointment.status === "CONFIRMED" && !t.appointment.reschedulePending ? t.appointmentId : null,
      canRequeue: t.stage === "CALLED" && mayRequeue(t.events.at(-1)!.at, now),
    })),
  };
}

type Command = { intent: string; appointment: string; office: string; token: number; version: number; value: number };
type Result = { error?: string; email?: string; message?: string; userId?: string };
export async function changeQueue(actor: Actor, command: Command): Promise<Result> {
  const { intent, appointment, token, value } = command;
  if (!canOpenAppointments(actor)) return { error: "Office queue unavailable." };
  if (intent !== "default" && intent !== "join" && (!Number.isSafeInteger(token) || token < 1 || token > 2147483647)) {
    return { error: "Select a token from the queue." };
  }
  const citizen = actor.role === "CITIZEN";
  const office = citizen ? {} : officeFilter(actor);
  const ownership = citizen ? { userId: actor.userId } : { office };
  const day = today();
  return prisma.$transaction(async tx => {
    const unavailable = { error: "This entry has changed. Refresh the queue and try again." };
    if (intent === "default") {
      if (citizen || !Number.isInteger(value) || value < 1 || value > 240) return { error: "Enter a service time from 1 to 240 minutes." };
      const result = await tx.office.updateMany({ where: { id: command.office, ...office }, data: { queueMinutes: value } });
      return result.count ? {} : unavailable;
    }
    const joining = intent === "join";
    if (joining && !citizen && !isActiveAdmin(actor)) return unavailable;
    const visit = await tx.appointment.findFirst({
      where: { ...ownership, ...(joining ? { id: appointment, ...eligible, visitOn: day } : { queueTokens: { some: { id: token, office } } }) },
      select: { id: true, userId: true, officeId: true },
    });
    if (!visit) return unavailable;
    // Serialize desk claims, arrivals and missed calls at the same office.
    await tx.$executeRaw`SELECT 1 FROM "Office" WHERE id = ${visit.officeId} FOR UPDATE`;
    const scoped = { appointmentId: visit.id, appointment: ownership, officeId: visit.officeId, office };
    let stage: Stage;
    let desk: number | null = null;
    let id = token;
    if (joining) {
      const current = await tx.appointment.findFirst({ where: { ...ownership, id: visit.id, officeId: visit.officeId, ...eligible, visitOn: day } });
      if (!current || current.queueCompletedOn?.getTime() === +day) return unavailable;
      if (!validSlot(current.slotStart)) return { error: "This appointment has an invalid time. Ask the office to correct it before checking in." };
      const existing = await tx.queueToken.findFirst({ where: { ...scoped, day } });
      if (existing && existing.stage !== "CANCELLED") return {};
      if (existing) {
        const reopened = await tx.queueToken.update({ where: { ...scoped, id: existing.id }, data: {
          stage: "WAITING", prioritySlot: current.slotStart, queuedAt: new Date(), events: { create: { stage: "WAITING" } },
        } });
        id = reopened.id;
      } else {
        const created = await tx.queueToken.create({ data: { appointmentId: visit.id, officeId: visit.officeId, day, prioritySlot: current.slotStart,
          events: { create: { stage: "WAITING" } } } });
        id = created.id;
      }
      stage = "WAITING";
    } else {
      const row = await tx.queueToken.findFirst({ where: { id, ...scoped }, include: { events: { orderBy: { id: "desc" }, take: 1 } } });
      if (!row || row.events[0]?.id !== command.version) return unavailable;
      if (intent === "delete") {
        if (citizen && row.stage !== "COMPLETED" && row.stage !== "CANCELLED") return unavailable;
        await tx.queueToken.deleteMany({ where: { ...scoped, id, stage: row.stage } });
        return {};
      }
      const waiting = row.stage === "WAITING";
      if (+row.day !== +day && intent !== "cancel") return unavailable;
      if (intent === "estimate" && !citizen && (waiting || row.stage === "CALLED" || row.stage === "IN_SERVICE")) {
        if (!Number.isInteger(value) || value < 1 || value > 240) return { error: "Enter 1 to 240 minutes." };
        await tx.queueToken.update({ where: { id, ...scoped }, data: { minutes: value } });
        return {};
      }
      let requeueSlot: string | undefined;
      if (intent === "cancel" && waiting) stage = "CANCELLED";
      else if (citizen) return unavailable;
      else if (intent === "call" && waiting) {
        if (!Number.isInteger(value) || value < 1 || value > 999) return { error: "Choose a desk from 1 to 999." };
        const line = { officeId: row.officeId, office, day };
        const next = await tx.queueToken.findFirst({ where: { ...line, stage: "WAITING" }, orderBy: order, select: { id: true } });
        if (next?.id !== id) return { error: "Call the first person in this office’s line." };
        if (await tx.queueToken.count({ where: { ...line, desk: value, stage: { in: ["CALLED", "IN_SERVICE"] } } })) return { error: "That desk is busy. Choose an available desk." };
        stage = "CALLED"; desk = value;
      } else if (intent === "start" && row.stage === "CALLED") { stage = "IN_SERVICE"; desk = row.desk; }
      else if (intent === "finish" && row.stage === "IN_SERVICE") { stage = "COMPLETED"; desk = row.desk; }
      else if (intent === "missed" && row.stage === "CALLED") {
        if (!mayRequeue(row.events[0].at, new Date())) return { error: "Allow one full minute after calling this token." };
        const tail = await tx.queueToken.aggregate({ where: { officeId: row.officeId, day, stage: "WAITING" }, _max: { prioritySlot: true } });
        requeueSlot = tail._max.prioritySlot ?? row.prioritySlot;
        stage = "WAITING";
      } else return unavailable;
      await tx.queueToken.update({ where: { ...scoped, id }, data: { stage, desk, prioritySlot: requeueSlot,
        queuedAt: requeueSlot ? new Date() : undefined, events: { create: { stage, desk } } } });
      if (stage === "COMPLETED") await tx.appointment.update({ where: { id: visit.id, ...ownership }, data: { queueCompletedOn: day } });
    }
    const recipient = await tx.profile.findUnique({ where: { userId: visit.userId }, select: { email: true } });
    const status = intent === "missed" ? "Missed call · Returned to the end of the queue" : stageLabel[stage];
    return {
      userId: visit.userId,
      email: recipient?.email,
      message: `Token ${id}: ${status}${desk ? " · Desk " + desk : ""}. Open your CitizenDesk queue for the latest update.`,
    };
  });
}

