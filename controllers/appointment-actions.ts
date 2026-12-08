"use server";
// CONTROLLER: book, move, and confirm an office visit. Every export re-checks who is asking.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmail } from "@/lib/email";
import { approveAppointment, bookAppointment, createDemoVisit, declineAppointment, rescheduleAppointment, rescheduleForDepartment } from "@/models/appointment";
import { appointmentManageScope, canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

function refresh(formSlug?: string) {
  revalidatePath("/appointments", "layout");
  revalidatePath("/dashboard");
  if (formSlug) revalidatePath(`/forms/${formSlug}`);
}

async function mailVisit(email: string, subject: string, text: string) {
  return sendEmail(email, subject, text);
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
  await mailVisit(profile.email, "Your visit request was received", `Your request for ${saved.when} at ${saved.office} was received. The office will approve or decline it.`);
  refresh(saved.formSlug);
  redirect("/appointments?notice=booked");
}

export async function rescheduleAppointmentAction(_previous: string, data: FormData): Promise<string> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return "Only a citizen can reschedule a visit.";
  const saved = await rescheduleAppointment(
    profile.userId,
    String(data.get("appointment") ?? ""),
    String(data.get("date") ?? ""),
    String(data.get("start") ?? ""),
    String(data.get("reason") ?? ""),
    data.get("remind") === "on",
  );
  if (!saved.ok) return saved.error;
  const subject = saved.reschedulePending
    ? "Your reschedule is pending"
    : saved.reopened
      ? "Your visit request was received"
      : saved.unchanged
        ? "Your visit details were saved"
        : saved.status === "CONFIRMED" ? "Your office visit was rescheduled" : "Your visit request was updated";
  const text = saved.reschedulePending
    ? `Your request to move the visit at ${saved.office} to ${saved.when} is waiting for the office.`
    : saved.reopened
      ? `Your request for ${saved.when} at ${saved.office} was received. The office will approve or decline it.`
      : saved.unchanged
        ? `Your visit at ${saved.office} stays on ${saved.when}.`
        : saved.status === "CONFIRMED"
          ? `Your office visit at ${saved.office} was moved.\n\nPrevious: ${saved.previous}\nNew: ${saved.when}\n\nThe previous time is free for someone else.`
          : `Your requested time at ${saved.office} is now ${saved.when}. It still needs the office to approve it.`;
  await mailVisit(profile.email, subject, text);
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
    await mailVisit(saved.email, "Your office visit is approved", `Your visit at ${saved.office} on ${saved.when} is approved. Bring your original documents.`);
    refresh(saved.formSlug);
    redirect(`/appointments/${id}?notice=approved`);
  }
  if (data.get("intent") === "decline") {
    const saved = await declineAppointment(id, scope, String(data.get("reason") ?? ""));
    if (!saved.ok) return saved.error;
    await mailVisit(saved.email, "Your office visit was declined", `Your visit at ${saved.office} on ${saved.when} was declined.\n\n${saved.reason}\n\nThe time is free again. You can request another time from My appointments.`);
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
  const saved = await rescheduleForDepartment(scope, id, String(data.get("date") ?? ""), String(data.get("start") ?? ""), String(data.get("reason") ?? ""), data.get("remind") === "on");
  if (!saved.ok) return saved.error;
  const text = saved.unchanged
    ? `Your visit at ${saved.office} stays on ${saved.when}. This time is approved.`
    : `The office moved your visit at ${saved.office}.\n\nPrevious: ${saved.previous}\nNew: ${saved.when}\n\nThis time is approved.`;
  await mailVisit(saved.email, saved.unchanged ? "Your visit details were saved" : "Your office visit was rescheduled", text);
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

