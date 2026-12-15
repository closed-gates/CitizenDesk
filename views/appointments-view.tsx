// VIEW: a citizen's visits, or the visits a department can see.
import Link from "next/link";
import { createDemoVisitAction } from "@/controllers/appointment-actions";
import type { AppointmentListData } from "@/controllers/appointments";
import { AppHeader } from "./app-header";

const STATUS_LABEL = { SCHEDULED: "Scheduled", CONFIRMED: "Confirmed", DECLINED: "Declined" } as const;

function formatDay(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export function AppointmentsView({ viewer, citizen, canManage, demo, notice, appointments }: AppointmentListData) {
  const upcoming = appointments.filter((item) => !item.reserved && (citizen ? item.upcoming : true));
  const earlier = citizen ? appointments.filter((item) => !item.upcoming && !item.reserved) : [];
  const reserved = appointments.filter((item) => item.reserved);
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/appointments" />
      <main className="page-main">
        <span className="page-eyebrow">What happens next?</span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{citizen ? "My appointments" : "Office visits"}</h1>
        <p className="page-lead">
          {citizen
            ? "Submitting a form reserves a time to bring the original documents. The office confirms it, and you can ask to move it."
            : "Each submitted form has a visit for the original documents. Open one to approve it, decline it, or move it."}
        </p>
        {notice && <p className="mt-4 rounded-xl bg-selected-surface px-4 py-3 text-sm text-ink" role="status">{notice}</p>}

        {citizen && demo && upcoming.length === 0 && (
          <form action={createDemoVisitAction} className="mt-6">
            <button type="submit" className="btn btn-primary">Set up a demo visit</button>
            <p className="mt-2 text-sm text-secondary">Creates a visit request on your account and fills one other time, so the office can approve, decline, or move it.</p>
          </form>
        )}

        {!citizen && (
          <Link href="/appointments/queue" className="btn btn-secondary mt-5">Today’s office queue</Link>
        )}
        <section className="mt-6">
          {upcoming.length === 0 ? (
            <p className="panel p-8 text-secondary">
              {citizen ? "No upcoming visits. Submitting a form reserves a time to bring the original documents." : "No upcoming visits for your department. A visit appears here when a citizen submits a form."}
            </p>
          ) : (
            <ul className="panel divide-y divide-line-item px-5">
              {upcoming.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-semibold text-ink">{item.service}</p>
                    <p className="text-sm text-secondary">{item.office} · {item.when}</p>
                    <p className="text-sm text-secondary">{item.reschedulePending ? "Pending reschedule" : STATUS_LABEL[item.status]}{item.citizen ? <> · <span data-person-name>{item.citizen}</span></> : ""}{!item.upcoming && item.status !== "DECLINED" ? " · This time has passed" : ""}{item.remind && item.remindOn ? ` · Reminder ${formatDay(item.remindOn)}` : ""}</p>
                  </div>
                  {citizen ? (
                    <Link href={`/appointments/${item.id}`} className="btn btn-secondary btn-sm">
                      {item.reschedulePending
                        ? "Pending reschedule"
                        : item.status === "DECLINED" && !item.citizenRescheduleUsed
                          ? "Request another time"
                          : item.status === "SCHEDULED" && !item.citizenRescheduleUsed
                            ? "Change request"
                            : "Open visit"}
                    </Link>
                  ) : canManage ? (
                    <Link href={`/appointments/${item.id}`} className="btn btn-secondary btn-sm">Manage</Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {reserved.length > 0 && !citizen && (
          <p className="mt-4 text-sm text-secondary">{reserved.length} reserved {reserved.length === 1 ? "seat is" : "seats are"} holding a time so it shows as full.</p>
        )}

        {earlier.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-semibold">Earlier visits</h2>
            <ul className="mt-3 space-y-2 text-sm text-secondary">
              {earlier.map((item) => (
                <li key={item.id}>
                  <Link href={`/appointments/${item.id}`} className="underline underline-offset-4">{item.service} · {item.when}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
