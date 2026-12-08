"use client";
// VIEW: the employee's decision on an application. Approve says what happens next; reject says
// why and what the citizen should do. The server checks both (models/application-workflow.ts).

import { startTransition, useActionState, useState } from "react";
import { reviewApplicationAction } from "@/controllers/application-actions";
import type { DraftState } from "@/controllers/types";

const choiceClass =
  "flex cursor-pointer gap-3 rounded-xl border border-line-choice bg-frame px-3.5 py-3 transition-colors duration-150 has-checked:border-selected has-checked:bg-selected-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus";

export function ReviewForm({ applicationId }: { applicationId: string }) {
  const [state, action, pending] = useActionState<DraftState, FormData>(reviewApplicationAction, null);
  const [decision, setDecision] = useState<"approve" | "reject" | "">("");
  const [after, setAfter] = useState<"OFFICE_VISIT" | "READY_BY_DATE" | "">("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={submit} className="panel mt-6 space-y-5 p-5 sm:p-6 print:hidden">
      <input type="hidden" name="application" value={applicationId} />
      <h2 className="text-lg font-semibold">Your decision</h2>

      <fieldset>
        <legend className="field-label">Does the information check out?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className={choiceClass}>
            <input
              type="radio"
              name="decision"
              value="approve"
              required
              onChange={() => setDecision("approve")}
              className="mt-1 size-4 accent-selected"
            />
            <span className="font-semibold text-item">Accept</span>
          </label>
          <label className={choiceClass}>
            <input
              type="radio"
              name="decision"
              value="reject"
              onChange={() => setDecision("reject")}
              className="mt-1 size-4 accent-selected"
            />
            <span className="font-semibold text-item">Decline</span>
          </label>
        </div>
      </fieldset>

      {decision === "approve" && (
        <>
          <fieldset>
            <legend className="field-label">What happens next?</legend>
            <div className="mt-2 grid gap-2">
              <label className={choiceClass}>
                <input
                  type="radio"
                  name="afterApproval"
                  value="OFFICE_VISIT"
                  required
                  onChange={() => setAfter("OFFICE_VISIT")}
                  className="mt-1 size-4 accent-selected"
                />
                <span>
                  <span className="block font-semibold text-item">The citizen visits the office</span>
                  <span className="block text-sm text-secondary">
                    Accepting schedules the visit. The citizen sees that time and can ask to move it.
                  </span>
                </span>
              </label>
              <label className={choiceClass}>
                <input
                  type="radio"
                  name="afterApproval"
                  value="READY_BY_DATE"
                  onChange={() => setAfter("READY_BY_DATE")}
                  className="mt-1 size-4 accent-selected"
                />
                <span>
                  <span className="block font-semibold text-item">No visit needed</span>
                  <span className="block text-sm text-secondary">You give the date the documents should be ready.</span>
                </span>
              </label>
            </div>
          </fieldset>
          {after === "READY_BY_DATE" && (
            <div>
              <label htmlFor="readyBy" className="field-label">
                Estimated date the documents are ready
              </label>
              <input id="readyBy" name="readyBy" type="date" required className="field-input w-auto" />
            </div>
          )}
          <div>
            <label htmlFor="approvalNote" className="field-label">
              Note to the citizen (optional)
            </label>
            <textarea
              id="approvalNote"
              name="approvalNote"
              rows={3}
              maxLength={1000}
              className="field-input h-auto py-2.5"
            />
          </div>
        </>
      )}

      {decision === "reject" && (
        <>
          <div>
            <label htmlFor="rejectionReason" className="field-label">
              Why is it not approved?
            </label>
            <textarea
              id="rejectionReason"
              name="rejectionReason"
              rows={4}
              required
              minLength={20}
              maxLength={2000}
              aria-describedby="rejectionReason-hint"
              className="field-input h-auto py-2.5"
            />
            <p id="rejectionReason-hint" className="field-hint">
              Name the field and what is wrong with it, for example: the father&rsquo;s NID number does not match his
              card.
            </p>
          </div>
          <div>
            <label htmlFor="nextSteps" className="field-label">
              What should the citizen do?
            </label>
            <textarea
              id="nextSteps"
              name="nextSteps"
              rows={4}
              required
              minLength={20}
              maxLength={2000}
              aria-describedby="nextSteps-hint"
              className="field-input h-auto py-2.5"
            />
            <p id="nextSteps-hint" className="field-hint">
              The exact steps, for example which document to check and that they should submit again.
            </p>
          </div>
        </>
      )}

      <p
        role="alert"
        className={
          state?.error ? "rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm font-medium text-danger" : "sr-only"
        }
      >
        {state?.error}
      </p>
      <button type="submit" disabled={pending || !decision} className="btn btn-primary">
        {pending ? "Saving…" : decision === "reject" ? "Send the reasons to the citizen" : "Approve application"}
      </button>
    </form>
  );
}
