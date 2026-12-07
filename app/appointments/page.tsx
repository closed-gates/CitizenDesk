import type { Metadata } from "next";
import { loadAppointmentList } from "@/controllers/appointments";
import { AppointmentsView } from "@/views/appointments-view";

export const metadata: Metadata = { title: "My appointments" };
export const instant = false;

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  return <AppointmentsView {...await loadAppointmentList(searchParams)} />;
}
