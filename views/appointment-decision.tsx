"use client";
// VIEW: an employee or admin approves or declines a citizen's visit request.

import { useActionState } from "react";
import { decideAppointmentAction } from "@/controllers/appointment-actions";

export function AppointmentDecision({ id, status, canApprove, reschedulePending = false }: { id: string; status: "SCHEDULED" | "CONFIRMED" | "DECLINED"; canApprove: boolean; reschedulePending?: boolean }) {
  const [error, action, saving] = useActionState(decideAppointmentAction, "");
  // Approved visits stay approved; only scheduled requests can be decided here.
  // Pending reschedules are confirmed by assigning a day on the calendar below.
  if (status !== "SCHEDULED") return null;
  if (reschedulePending) {
    return (
      <form action={action} className="panel space-y-4 p-5 sm:p-6">
        <input type="hidden" name="appointment" value={id} />
        <h2 className="text-lg font-semibold">This reschedule is waiting</h2>
        <p className="text-sm text-secondary">
          Assign a day on the calendar to confirm the new visit time, or decline the request here.
        </p>
        <label className="field-label">
          Reason for declining
          <textarea name="reason" className="field-input" minLength={10} maxLength={300} />
          <span className="field-hint">Required when you decline. At least 10 characters.</span>
        </label>
        <button type="submit" name="intent" value="decline" className="btn btn-secondary" disabled={saving}>
          Decline
        </button>
        {error && <p className="rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
      </form>
    );
  }
  return (
    <form action={action} className="panel space-y-4 p-5 sm:p-6">
      <input type="hidden" name="appointment" value={id} />
      <h2 className="text-lg font-semibold">This request is waiting</h2>
      {canApprove && (
        <button type="submit" name="intent" value="approve" className="btn btn-primary" formNoValidate disabled={saving}>
          {saving ? "Saving…" : "Approve"}
        </button>
      )}
      <label className="field-label">
        Reason for declining
        <textarea name="reason" className="field-input" minLength={10} maxLength={300} />
        <span className="field-hint">Required when you decline. At least 10 characters.</span>
      </label>
      <button type="submit" name="intent" value="decline" className="btn btn-secondary" disabled={saving}>
        Decline
      </button>
      {error && <p className="rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
    </form>
  );
}
