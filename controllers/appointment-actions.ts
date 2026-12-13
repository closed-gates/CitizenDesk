"use server";
// CONTROLLER: book, move, and confirm an office visit. Every export re-checks who is asking.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  approveAppointment,
  appointmentNotifyFields,
  bookAppointment,
  createDemoVisit,
  declineAppointment,
  rescheduleAppointment,
  rescheduleForDepartment,
} from "@/models/appointment";
import { notifyAppointmentLifecycle, notifyInAppOnly } from "@/models/notification-events";
import { appointmentManageScope, canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

function refresh(formSlug?: string) {
  revalidatePath("/appointments", "layout");
  revalidatePath("/dashboard");
  if (formSlug) revalidatePath(`/forms/${formSlug}`);
}

async function inboxStatus(userId: string, appointmentId: string, title: string, body: string) {
  await notifyInAppOnly({
    userId,
    notificationType: "APPLICATION_STATUS_UPDATE",
    sourceKind: "appointment",
    sourceId: appointmentId,
    cycleId: appointmentId,
    payload: { title, body },
  });
}

export async function bookAppointmentAction(_previous: string, data: FormData): Promise<string> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return "Only a citizen can book a visit.";
  const saved = await bookAppointment(
    profile.userId,
    String(data.get("application") ?? ""),
    String(data.get("office") ?? ""),
    String(data.get("date") ?? ""),
    String(data.get("start") ?? ""),
    data.get("remind") === "on",
  );
  if (!saved.ok) return saved.error;
  await inboxStatus(profile.userId, saved.id, "Visit request received", `${saved.when} at ${saved.office}`);
  refresh(saved.formSlug);
  redirect("/appointments?notice=booked");
}

export async function rescheduleAppointmentAction(_previous: string, data: FormData): Promise<string> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return "Only a citizen can reschedule a visit.";
  const appointmentId = String(data.get("appointment") ?? "");
  const saved = await rescheduleAppointment(
    profile.userId,
    appointmentId,
    String(data.get("date") ?? ""),
    String(data.get("start") ?? ""),
    String(data.get("reason") ?? ""),
    data.get("remind") === "on",
  );
  if (!saved.ok) return saved.error;

  const fields = await appointmentNotifyFields(saved.id);
  if (saved.reschedulePending || saved.reopened || saved.status !== "CONFIRMED") {
    await inboxStatus(
      profile.userId,
      saved.id,
      saved.reschedulePending ? "Reschedule pending" : "Visit request updated",
      `${saved.when} at ${saved.office}`,
    );
  } else if (fields && !saved.unchanged) {
    await notifyAppointmentLifecycle({
      userId: fields.userId,
      appointmentId: fields.appointmentId,
      kind: "APPOINTMENT_RESCHEDULED",
      serviceName: fields.serviceName,
      officeName: fields.officeName,
      visitOn: fields.visitOn,
      slotStart: fields.slotStart,
      remind: fields.remind,
    });
  }

  refresh(saved.formSlug);
  const notice = saved.reschedulePending ? "pending" : saved.reopened ? "booked" : saved.unchanged ? "updated" : "moved";
  redirect(`/appointments?notice=${notice}`);
}

export async function decideAppointmentAction(_previous: string, data: FormData): Promise<string> {
  const profile = await requireProfile();
  const scope = appointmentManageScope(profile);
  if (scope === undefined) return "You cannot manage this visit.";
  const id = String(data.get("appointment") ?? "");
  if (data.get("intent") === "approve") {
    const saved = await approveAppointment(id, scope);
    if (!saved.ok) return saved.error;
    const fields = await appointmentNotifyFields(id);
    if (fields) {
      await notifyAppointmentLifecycle({
        userId: fields.userId,
        appointmentId: fields.appointmentId,
        kind: "APPOINTMENT_CONFIRMED",
        serviceName: fields.serviceName,
        officeName: fields.officeName,
        visitOn: fields.visitOn,
        slotStart: fields.slotStart,
        remind: fields.remind,
      });
    }
    refresh(saved.formSlug);
    redirect(`/appointments/${id}?notice=approved`);
  }
  if (data.get("intent") === "decline") {
    const saved = await declineAppointment(id, scope, String(data.get("reason") ?? ""));
    if (!saved.ok) return saved.error;
    const fields = await appointmentNotifyFields(id);
    if (fields) {
      await notifyAppointmentLifecycle({
        userId: fields.userId,
        appointmentId: fields.appointmentId,
        kind: "APPOINTMENT_CANCELLED",
        serviceName: fields.serviceName,
        officeName: fields.officeName,
        visitOn: fields.visitOn,
        slotStart: fields.slotStart,
        remind: fields.remind,
      });
    }
    refresh(saved.formSlug);
    redirect(`/appointments/${id}?notice=declined`);
  }
  return "Choose approve or decline.";
}

export async function staffRescheduleAction(_previous: string, data: FormData): Promise<string> {
  const profile = await requireProfile();
  const scope = appointmentManageScope(profile);
  if (scope === undefined) return "You cannot manage this visit.";
  const id = String(data.get("appointment") ?? "");
  const saved = await rescheduleForDepartment(
    scope,
    id,
    String(data.get("date") ?? ""),
    String(data.get("start") ?? ""),
    String(data.get("reason") ?? ""),
    data.get("remind") === "on",
  );
  if (!saved.ok) return saved.error;
  const fields = await appointmentNotifyFields(id);
  if (fields && !saved.unchanged) {
    await notifyAppointmentLifecycle({
      userId: fields.userId,
      appointmentId: fields.appointmentId,
      kind: "APPOINTMENT_RESCHEDULED",
      serviceName: fields.serviceName,
      officeName: fields.officeName,
      visitOn: fields.visitOn,
      slotStart: fields.slotStart,
      remind: fields.remind,
    });
  } else if (fields) {
    await notifyAppointmentLifecycle({
      userId: fields.userId,
      appointmentId: fields.appointmentId,
      kind: "APPOINTMENT_CONFIRMED",
      serviceName: fields.serviceName,
      officeName: fields.officeName,
      visitOn: fields.visitOn,
      slotStart: fields.slotStart,
      remind: fields.remind,
    });
  }
  refresh(saved.formSlug);
  redirect(`/appointments/${id}?notice=${saved.unchanged ? "updated" : "moved"}`);
}

export async function createDemoVisitAction(data: FormData) {
  const profile = await requireProfile();
  if (String(data.get("intent") ?? "") === "stop") redirect("/appointments");
  if (!canSaveProgress(profile) || process.env.NEON_BRANCH !== "dev") redirect("/appointments");
  const created = await createDemoVisit(profile.userId);
  refresh();
  if (!created.ok) redirect(`/appointments?notice=${encodeURIComponent(created.error)}`);
  redirect(`/appointments/${created.id}`);
}
