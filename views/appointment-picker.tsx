"use client";
// VIEW: pick an open office time, then confirm the change before it is saved.

import { startTransition, useActionState, useState } from "react";
import { bookAppointmentAction, rescheduleAppointmentAction, staffRescheduleAction } from "@/controllers/appointment-actions";
import type { VisitDay } from "@/models/appointment-rules";

type Current = { date: string; slot: string; when: string; remind: boolean; holdsSeat?: boolean };

export function AppointmentPicker({
  mode,
  applicationId,
  appointmentId,
  offices,
  current,
}: {
  mode: "book" | "move" | "staff";
  applicationId: string;
  appointmentId?: string;
  offices: { id: string; name: string; address: string; days: VisitDay[] }[];
  current?: Current;
}) {
  const action = mode === "book" ? bookAppointmentAction : mode === "staff" ? staffRescheduleAction : rescheduleAppointmentAction;
  const [error, submit, pending] = useActionState(action, "");
  const [officeId, setOfficeId] = useState(offices[0]?.id ?? "");
  const office = offices.find((item) => item.id === officeId) ?? offices[0];
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [reason, setReason] = useState("");
  const [remind, setRemind] = useState(current?.remind ?? true);
  const [confirming, setConfirming] = useState(false);

  const day = office?.days.find((item) => item.date === date);
  const slot = day?.slots.find((item) => item.start === start);
  const weeks = office ? chunkWeeks(office.days) : [];

  function pickDay(next: string) {
    setDate(next);
    setStart("");
    setConfirming(false);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData();
    data.set("application", applicationId);
    if (appointmentId) data.set("appointment", appointmentId);
    data.set("office", officeId);
    data.set("date", date);
    data.set("start", start);
    data.set("reason", reason);
    if (remind) data.set("remind", "on");
    startTransition(() => submit(data));
  }

  if (!office) return <p className="panel mt-6 p-6 text-secondary">No office has an open time for this service.</p>;

  return (
    <form onSubmit={save} className="mt-6 space-y-4">
      {offices.length > 1 && (
        <label className="field-label">
          Office
          <select className="field-input" value={officeId} onChange={(event) => { setOfficeId(event.target.value); setDate(""); setStart(""); setConfirming(false); }}>
            {offices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      )}
      {offices.length === 1 && <p className="text-sm text-secondary">{office.address ? `${office.name}. ${office.address}` : office.name}</p>}

      <section className="panel p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Choose a day</h2>
        <p className="mt-1 text-sm text-secondary">Closed days, holidays, and days with no free time cannot be selected.</p>
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase text-secondary">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => <span key={name}>{name}</span>)}
          </div>
          {weeks.map((week) => (
            <div key={week.find((item) => item)?.date ?? "pad"} className="grid grid-cols-7 gap-1">
              {week.map((item, index) => {
                if (!item) return <span key={`empty-${index}`} />;
                const open = item.slots.some((choice) => !choice.full);
                const selected = item.date === date;
                return (
                  <button
                    key={item.date}
                    type="button"
                    disabled={!open}
                    onClick={() => pickDay(item.date)}
                    className={`rounded-lg px-1 py-2 text-center text-sm ${selected ? "bg-primary font-semibold text-white" : open ? "bg-selected-surface text-ink" : "text-muted"} disabled:cursor-not-allowed`}
                  >
                    {Number(item.date.slice(8))}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {day && (
        <section className="panel p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Choose a time</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {day.slots.map((choice) => {
              const kept = current?.holdsSeat !== false && current?.date === date && current.slot === choice.start;
              return (
                <button
                  key={choice.start}
                  type="button"
                  disabled={choice.full && !kept}
                  onClick={() => { setStart(choice.start); setConfirming(false); }}
                  className={`rounded-full px-3 py-1.5 text-sm ${start === choice.start ? "bg-primary font-semibold text-white" : "bg-selected-surface text-ink"} disabled:cursor-not-allowed disabled:text-muted`}
                >
                  {choice.full && !kept ? `${choice.label} · Full` : choice.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {slot && !confirming && (
        <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)}>
          Review this time
        </button>
      )}

      {slot && confirming && (
        <section className="panel space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Confirm the visit</h2>
          {current ? (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-secondary">Current time</dt>
                <dd className="font-semibold">{current.when}</dd>
              </div>
              <div>
                <dt className="text-secondary">New time</dt>
                <dd className="font-semibold">{longDate(date)}, {slot.label}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm">New time: <span className="font-semibold">{longDate(date)}, {slot.label}</span> at {office.name}.</p>
          )}
          {mode !== "book" && (
            <label className="field-label">
              Reason (optional)
              <textarea className="field-input" maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={remind} onChange={(event) => setRemind(event.target.checked)} />
            <span>
              {mode === "staff"
                ? "Send the citizen a reminder the day before the new visit."
                : current?.holdsSeat !== false && current?.remind
                  ? "Keep a reminder, and move it to the day before the new visit."
                  : "Remind me the day before."}
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Confirm"}</button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>Back</button>
          </div>
        </section>
      )}

      {error && <p className="rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
    </form>
  );
}

function chunkWeeks(days: VisitDay[]) {
  const first = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const padded: (VisitDay | null)[] = [...Array(first).fill(null), ...days];
  const weeks: (VisitDay | null)[][] = [];
  for (let index = 0; index < padded.length; index += 7) {
    const week = padded.slice(index, index + 7);
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

function longDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}
