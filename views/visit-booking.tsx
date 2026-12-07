// VIEW: the approved application points at the visit, which is booked and moved under Appointments.
import Link from "next/link";

export function VisitBooking({
  applicationId,
  appointmentId,
  booked,
}: {
  applicationId: string;
  appointmentId: string | null;
  booked: string | null;
}) {
  const href = appointmentId ? `/appointments/${appointmentId}` : `/appointments/book/${applicationId}`;
  return (
    <div className="mt-4 rounded-xl bg-white/[0.13] p-4">
      <p className="text-white">
        {booked
          ? <>Your office visit is set for <span className="font-semibold">{booked}</span>. The office confirms the time, and you can move it from Appointments.</>
          : "Choose an open day and time at the office that handles this service."}
      </p>
      <Link href={href} className="btn mt-3 bg-white text-primary">
        {appointmentId ? "View this visit" : "Choose a time"}
      </Link>
    </div>
  );
}
