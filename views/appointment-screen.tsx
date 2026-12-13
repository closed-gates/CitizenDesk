// VIEW: booking and rescheduling one visit.
import Link from "next/link";
import type { AppointmentBookingData, AppointmentPageData } from "@/controllers/appointments";
import { AppHeader } from "./app-header";
import { AppointmentDecision } from "./appointment-decision";
import { AppointmentPicker } from "./appointment-picker";
import { CitizenQueue } from "./queue-view";

const STATUS_LABEL = { SCHEDULED: "Scheduled", CONFIRMED: "Confirmed", DECLINED: "Declined" } as const;

export function AppointmentRescheduleView({ viewer, visit, queue, notice }: Extract<AppointmentPageData, { kind: "citizen" }>) {
  if (visit.reschedulePending) {
    return (
      <div className="page-shell">
        <AppHeader name={viewer.name} role={viewer.role} current="/appointments" />
        <main className="page-main">
          <Link href="/appointments" className="text-sm font-semibold text-primary underline underline-offset-4">← My appointments</Link>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Pending reschedule</h1>
          <p className="page-lead">
            {visit.service} at {visit.office}. Bring the original documents to this visit.
            {" "}{STATUS_LABEL[visit.status]}. Current time: {visit.when}. The office still needs to approve this new time.
          </p>
        </main>
      </div>
    );
  }

  const inQueue = queue.tokens.length > 0 || queue.visits.length > 0;
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/appointments" />
      <main className="page-main">
        <Link href="/appointments" className="text-sm font-semibold text-primary underline underline-offset-4">← My appointments</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {inQueue
            ? "Your office visit"
            : visit.canMove
              ? visit.status === "DECLINED"
                ? "Request another time"
                : visit.status === "SCHEDULED"
                  ? "Change your request"
                  : "Reschedule"
              : "Your office visit"}
        </h1>
        {notice && <p className="mt-4 rounded-xl bg-selected-surface px-4 py-3 text-sm text-ink" role="status">{notice}</p>}
        <p className="page-lead">
          {visit.service} at {visit.office}. Bring the original documents to this visit. {STATUS_LABEL[visit.status]}. Current time: {visit.when}.
          {visit.status === "SCHEDULED" && " The office still needs to approve this time."}
          {visit.status === "DECLINED" && visit.reason && <> The office declined it: <span data-no-translate>{visit.reason}</span></>}
        </p>
        {visit.moveBlocked && (
          <p className="mt-4 rounded-xl bg-selected-surface px-4 py-3 text-sm text-ink" role="status">{visit.moveBlocked}</p>
        )}
        {visit.note && <p className="mt-4 rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="status" data-no-translate>{visit.note}</p>}
        <CitizenQueue queue={queue} compact />
        {visit.canMove && <AppointmentPicker
          mode="move"
          applicationId={visit.applicationId}
          appointmentId={visit.id}
          offices={[{ id: visit.officeId, name: visit.office, address: "", days: visit.days }]}
          current={{ date: visit.date, slot: visit.slot, when: visit.when, remind: visit.remind, holdsSeat: visit.status !== "DECLINED" }}
        />}
      </main>
    </div>
  );
}

export function AppointmentManageView({ viewer, visit, notice }: Extract<AppointmentPageData, { kind: "staff" }>) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/appointments" />
      <main className="page-main">
        <Link href="/appointments" className="text-sm font-semibold text-primary underline underline-offset-4">← Office visits</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{visit.service}</h1>
        <p className="page-lead">The citizen brings the original documents to this visit. Approve it, decline it, or move it.</p>
        {notice && <p className="mt-4 rounded-xl bg-selected-surface px-4 py-3 text-sm text-ink" role="status">{notice}</p>}
        <dl className="panel mt-6 grid gap-3 p-5 text-sm sm:grid-cols-2 sm:p-6">
          {[
            ["Citizen", visit.citizen],
            ["Office", visit.office],
            ["Department", visit.department],
            ["Status", visit.reschedulePending ? "Pending reschedule" : STATUS_LABEL[visit.status]],
            ["Time", visit.when],
            ["Reminder", visit.remind ? "The day before the visit" : "None"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-secondary">{label}</dt>
              <dd className="font-semibold text-ink" data-no-translate>{value}</dd>
            </div>
          ))}
          {visit.reason && (
            <div className="sm:col-span-2">
              <dt className="text-secondary">Note</dt>
              <dd className="font-semibold text-ink" data-no-translate>{visit.reason}</dd>
            </div>
          )}
        </dl>
        {visit.note && <p className="mt-4 rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="status" data-no-translate>{visit.note}</p>}
        <div className="mt-4">
          {visit.queueLocked ? <Link className="btn btn-secondary" href={`/appointments/queue?office=${visit.officeId}`}>Open office queue</Link>
            : <AppointmentDecision id={visit.id} status={visit.status} canApprove={visit.canApprove} reschedulePending={visit.reschedulePending} />}
        </div>
        {visit.canMove && (
          <>
            <h2 className="mt-8 text-lg font-semibold">Move this visit</h2>
            <p className="mt-1 text-sm text-secondary">Choosing a new time approves the visit and frees the previous one.</p>
            <AppointmentPicker
              mode="staff"
              applicationId={visit.applicationId}
              appointmentId={visit.id}
              offices={[{ id: visit.officeId, name: visit.office, address: "", days: visit.days }]}
              current={{ date: visit.date, slot: visit.slot, when: visit.when, remind: visit.remind }}
            />
          </>
        )}
      </main>
    </div>
  );
}

export function AppointmentBookView({ viewer, error, visit }: AppointmentBookingData) {
  const bookable = visit && visit.offices && visit.applicationId ? visit : null;
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/appointments" />
      <main className="page-main">
        <Link href="/appointments" className="text-sm font-semibold text-primary underline underline-offset-4">← My appointments</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Choose a visit time</h1>
        {error || !bookable ? (
          <p className="panel mt-6 p-6 text-secondary">{error ?? "This visit cannot be booked."}</p>
        ) : (
          <>
            <p className="page-lead">{bookable.service}. Pick an open day and time. Full times stay disabled.</p>
            <AppointmentPicker mode="book" applicationId={bookable.applicationId} offices={bookable.offices} />
          </>
        )}
      </main>
    </div>
  );
}
