"use client";
// VIEW: the citizen picks (or moves) the day of their office visit after an approval.

import { startTransition, useActionState } from "react";
import { bookVisitAction } from "@/controllers/form-actions";
import type { DraftState } from "@/controllers/types";

export function VisitBooking({
  applicationId,
  formSlug,
  booked,
}: {
  applicationId: string;
  formSlug: string;
  booked: string | null; // already formatted
}) {
  const [state, action, pending] = useActionState<DraftState, FormData>(bookVisitAction, null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-xl bg-white/[0.13] p-4">
      <input type="hidden" name="application" value={applicationId} />
      <input type="hidden" name="form" value={formSlug} />
      <p className="text-white">
        {booked ? (
          <>
            Your office visit is booked for <span className="font-semibold">{booked}</span>. Bring your original
            documents. You can move it below.
          </>
        ) : (
          "Choose the day you will visit the office. Offices are open Sunday to Thursday."
        )}
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-2.5">
        <div>
          <label htmlFor="visitDate" className="block text-sm font-semibold text-timeline-eyebrow">
            Visit date
          </label>
          <input id="visitDate" name="visitDate" type="date" required className="field-input w-auto" />
        </div>
        <button type="submit" disabled={pending} className="btn bg-white text-primary">
          {pending ? "Saving…" : booked ? "Move my visit" : "Book this day"}
        </button>
      </div>
      <p
        role="alert"
        className={state?.error ? "mt-3 rounded-lg bg-white px-3 py-2 text-sm font-medium text-danger" : "sr-only"}
      >
        {state?.error}
      </p>
    </form>
  );
}
