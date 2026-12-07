import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadAppointmentBooking } from "@/controllers/appointments";
import { AppointmentBookView } from "@/views/appointment-screen";

export const metadata: Metadata = { title: "Book a visit" };
export const instant = false;

export default async function BookVisitPage({ params }: { params: Promise<{ applicationId: string }> }) {
  const { applicationId } = await params;
  const data = await loadAppointmentBooking(applicationId);
  if (data.redirectId) redirect(`/appointments/${data.redirectId}`);
  return <AppointmentBookView {...data} />;
}
