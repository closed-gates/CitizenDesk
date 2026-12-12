// CONTROLLER: who may see office visits, and the data for the list, booking, and reschedule pages.
import { notFound } from "next/navigation";
import {
  listDepartmentAppointments,
  listMyAppointments,
  loadBookingVisit,
  loadManagedVisit,
  loadOwnedVisit,
} from "@/models/appointment";
import { appointmentManageScope, canOpenAppointments, canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";
import { readQueue } from "@/models/office-queue";

async function requireAppointments() {
  const profile = await requireProfile();
  if (!canOpenAppointments(profile)) notFound();
  return profile;
}

export async function loadAppointmentList(params: Promise<{ notice?: string }>) {
  const profile = await requireAppointments();
  const { notice } = await params;
  const citizen = canSaveProgress(profile);
  const appointments = citizen
    ? await listMyAppointments(profile.userId)
    : await listDepartmentAppointments(appointmentManageScope(profile) ?? null);
  return {
    viewer: { name: profile.name, role: profile.role },
    citizen,
    canManage: appointmentManageScope(profile) !== undefined,
    demo: citizen && process.env.NEON_BRANCH === "dev",
    notice: appointmentNotice(notice),
    appointments,
  };
}

export async function loadAppointmentPage(id: string, params: Promise<{ notice?: string }>) {
  const profile = await requireAppointments();
  const { notice } = await params;
  if (canSaveProgress(profile)) {
    const visit = await loadOwnedVisit(profile.userId, id);
    if (!visit) notFound();
    return { kind: "citizen" as const, viewer: { name: profile.name, role: profile.role }, visit, queue: await readQueue(profile, false, id), notice: appointmentNotice(notice) };
  }
  const scope = appointmentManageScope(profile);
  if (scope === undefined) notFound();
  const visit = await loadManagedVisit(id, scope);
  if (!visit) notFound();
  return { kind: "staff" as const, viewer: { name: profile.name, role: profile.role }, visit, notice: appointmentNotice(notice) };
}

function appointmentNotice(notice?: string) {
  if (notice === "booked") return "Your visit request was sent to the office.";
  if (notice === "moved") return "The visit was moved and the previous time is free again.";
  if (notice === "approved") return "The visit is approved.";
  if (notice === "declined") return "The visit was declined and that time is free again.";
  if (notice === "updated") return "The visit time stayed the same. The note and reminder were saved.";
  if (notice === "pending") return "Your new time is a pending reschedule. The office still needs to approve it.";
  if (!notice || notice.length > 240) return null;
  return notice;
}

export async function loadAppointmentBooking(applicationId: string) {
  const profile = await requireAppointments();
  if (!canSaveProgress(profile)) notFound();
  const visit = await loadBookingVisit(profile.userId, applicationId);
  if (!visit.ok) return { viewer: { name: profile.name, role: profile.role }, error: visit.error, visit: null };
  if (visit.existingId) return { viewer: { name: profile.name, role: profile.role }, error: null, visit, redirectId: visit.existingId };
  return { viewer: { name: profile.name, role: profile.role }, error: null, visit, redirectId: null };
}

export type AppointmentListData = Awaited<ReturnType<typeof loadAppointmentList>>;
export type AppointmentPageData = Awaited<ReturnType<typeof loadAppointmentPage>>;
export type AppointmentBookingData = Awaited<ReturnType<typeof loadAppointmentBooking>>;
