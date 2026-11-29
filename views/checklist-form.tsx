"use client";
// VIEW: the questionnaire. The server builds the checklist (controllers/checklist-actions.ts);
// this only collects answers and shows the result.

import { startTransition, useActionState, useState } from "react";
import { checklistAction } from "@/controllers/checklist-actions";
import type { ChecklistState } from "@/controllers/types";
import type { Answers, Question } from "@/models/checklist";

export function ChecklistForm({
  serviceSlug,
  canSave,
  questions,
  savedAnswers,
  initial,
}: {
  serviceSlug: string;
  canSave: boolean; // citizens only; staff build the checklist to preview it
  questions: Question[];
  savedAnswers: Answers | null;
  initial: ChecklistState;
}) {
  const [state, formAction, pending] = useActionState(checklistAction, initial);
  const [answers, setAnswers] = useState<Answers>(savedAnswers ?? {});
  // Display only: a follow-up question (re-issue reason) shows once its earlier answer matches.
  // The server ignores answers to questions that are not asked (parseAnswers).
  const asked = (q: Question) =>
    !q.showWhen || Object.entries(q.showWhen).every(([k, allowed]) => allowed.includes(answers[k]));

  function track(event: React.FormEvent<HTMLFormElement>) {
    const next: Answers = {};
    for (const [key, value] of new FormData(event.currentTarget)) if (typeof value === "string") next[key] = value;
    setAnswers(next);
  }

  // Submitted by hand so the chosen answers stay selected, and so we know which button was used.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(formData));
  }

  return (
    <div className="mt-8 grid items-start gap-4 lg:grid-cols-12">
      <form onChange={track} onSubmit={submit} className="panel space-y-6 p-5 sm:p-6 lg:col-span-5">
        <input type="hidden" name="service" value={serviceSlug} />
        <h2 className="text-lg font-semibold">About your application</h2>
        {questions.map((question) => (
          <fieldset key={question.key} hidden={!asked(question)} disabled={!asked(question)}>
            <legend className="field-label">{question.label}</legend>
            <div className="mt-2 grid gap-2">
              {question.options.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-line-choice bg-frame px-3.5 py-2.5 transition-colors duration-150 has-checked:border-selected has-checked:bg-selected-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
                >
                  <input
                    type="radio"
                    name={question.key}
                    value={option.value}
                    required
                    defaultChecked={savedAnswers?.[question.key] === option.value}
                    className="size-4 accent-selected outline-none"
                  />
                  <span className="text-item">{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <p
          role="alert"
          className={
            state?.error ? "rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm font-medium text-danger" : "sr-only"
          }
        >
          {state?.error}
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button type="submit" name="intent" value="build" disabled={pending} className="btn btn-primary">
            {pending ? "Working…" : "Show my checklist"}
          </button>
          {canSave && (
            <button type="submit" name="intent" value="save" disabled={pending} className="btn btn-secondary">
              Save to my dashboard
            </button>
          )}
        </div>
      </form>

      <section aria-live="polite" className="lg:col-span-7">
        {state?.items ? (
          <div className="panel p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {state.items.length === 1 ? "You need 1 document" : `You need ${state.items.length} documents`}
              </h2>
              {state.saved && <p className="text-sm font-medium text-verified">Saved to your dashboard</p>}
            </div>
            <ol className="mt-3">
              {state.items.map((item) => (
                <li key={item.id} className="flex gap-3 border-b border-line-item py-3 last:border-0">
                  <span
                    className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-shield text-verified"
                    aria-hidden="true"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m2.5 6.5 2.2 2L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div>
                    <p className="font-medium text-ink">
                      {item.name}
                      {!item.required && <span className="font-normal text-secondary"> (optional)</span>}
                    </p>
                    {item.detail && <p className="text-sm text-secondary">{item.detail}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-step p-6 text-secondary">
            Answer the questions and choose <span className="font-semibold text-label">Show my checklist</span>. Your
            list of documents appears here. You upload the same documents when you fill in the application form.
          </div>
        )}
      </section>
    </div>
  );
}
