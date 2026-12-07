import type { Metadata } from "next";
import { loadAppointmentPage } from "@/controllers/appointments";
import { AppointmentManageView, AppointmentRescheduleView } from "@/views/appointment-screen";

export const metadata: Metadata = { title: "Appointment" };
export const instant = false;

export default async function AppointmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { id } = await params;
  const page = await loadAppointmentPage(id, searchParams);
  return page.kind === "citizen" ? <AppointmentRescheduleView {...page} /> : <AppointmentManageView {...page} />;
}
