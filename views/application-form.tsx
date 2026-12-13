"use client";
// VIEW: the application form. Sections and fields appear and disappear as the citizen answers; the
// server applies the same rules when saving (models/application-form.ts, cleanDraft). Read-only
// when the application is submitted or approved, and for staff reviewing it.

import { startTransition, useActionState, useState } from "react";
import { saveDraftAction } from "@/controllers/form-actions";
import type { DraftState } from "@/controllers/types";
import type { UploadedDocument } from "@/models/application-document";
import type { DraftValues, Field, FormDefinition } from "@/models/application-form";
import type { Status as ApplicationStatus } from "@/models/application-workflow";
import { DocumentUploads } from "./document-uploads";
import type { VaultDocumentView } from "@/models/vault";

// Display only: the server's isShown() decides what is saved.
const shown = (item: { showWhen?: Record<string, string[]> }, values: DraftValues) =>
  !item.showWhen || Object.entries(item.showWhen).every(([key, allowed]) => allowed.includes(values[key]));

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(iso));

export function ApplicationForm({
  form,
  editable,
  values: initial,
  uploads,
  vaultDocuments = [],
  resubmit = false,
  status = null,
}: {
  form: FormDefinition;
  editable: boolean;
  values: DraftValues;
  uploads: UploadedDocument[];
  vaultDocuments?: VaultDocumentView[];
  resubmit?: boolean; // after a rejection
  status?: ApplicationStatus | null;
}) {
  const [values, setValues] = useState<DraftValues>(initial);
  const [state, formAction, pending] = useActionState<DraftState, FormData>(saveDraftAction, null);

  // Read every answer on each change so conditional sections follow along.
  function track(event: React.FormEvent<HTMLFormElement>) {
    const next: DraftValues = {};
    for (const [key, value] of new FormData(event.currentTarget)) if (typeof value === "string") next[key] = value;
    setValues(next);
  }

  // Submitted by hand so the typed answers are not cleared, and so we know which button was used.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(formData));
  }

  return (
    <div className="mt-8 space-y-4">
      <form id="application-form" onChange={track} onSubmit={submit} className="space-y-4">
        <input type="hidden" name="form" value={form.slug} />
        <fieldset disabled={!editable} className="space-y-4">
          {form.sections.map((section) => (
            // Hidden sections are disabled too, so their old values are not sent.
            <fieldset
              key={section.title}
              hidden={!shown(section, values)}
              disabled={!shown(section, values)}
              className="panel p-5 sm:p-6"
            >
              <legend className="sr-only">{section.title}</legend>
              <h2 className="text-lg font-semibold" aria-hidden="true">
                {section.title}
              </h2>
              {section.note && <p className="mt-1 text-sm text-secondary">{section.note}</p>}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {section.fields.map((field) => (
                  <FieldInput key={field.key} field={field} value={initial[field.key]} hidden={!shown(field, values)} />
                ))}
              </div>
            </fieldset>
          ))}
        </fieldset>
      </form>

      <DocumentUploads
        formSlug={form.slug}
        documents={form.documents}
        values={values}
        uploads={uploads}
        vaultDocuments={vaultDocuments}
        editable={editable}
      />

      <div className="panel sticky bottom-4 space-y-3 p-4 print:hidden">
        {editable && <Result state={state} />}
        <div className="flex flex-col items-start gap-2">
          {!editable && status === "SUBMITTED" && (
            <p className="text-base font-semibold text-ink" role="status">The form has been submitted</p>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            {editable && (
              <>
                <button
                  type="submit"
                  form="application-form"
                  name="intent"
                  value="submit"
                  disabled={pending}
                  className="btn btn-primary"
                >
                  {pending ? "Working…" : resubmit ? "Submit again for review" : "Submit for review"}
                </button>
                <button
                  type="submit"
                  form="application-form"
                  name="intent"
                  value="save"
                  disabled={pending}
                  className="btn btn-secondary"
                >
                  Save draft
                </button>
              </>
            )}
            <button type="button" onClick={() => window.print()} className="btn btn-secondary">
              Print
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldInput({ field, value, hidden }: { field: Field; value?: string; hidden: boolean }) {
  const id = `field-${field.key}`;
  const hintId = field.hint ? `${id}-hint` : undefined;
  const common = { id, name: field.key, defaultValue: value, disabled: hidden, "aria-describedby": hintId };

  return (
    <div hidden={hidden} className={field.type === "textarea" ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="field-label">
        {field.label}
        {field.required && (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        )}
        {field.required && <span className="sr-only"> (required)</span>}
      </label>
      {field.type === "select" ? (
        <select {...common} className="field-input">
          <option value="">Choose…</option>
          {field.options?.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea {...common} rows={3} maxLength={300} className="field-input h-auto py-2.5" />
      ) : (
        <input {...common} type={field.type} maxLength={300} className="field-input" />
      )}
      {field.hint && (
        <p id={hintId} className="field-hint">
          {field.hint}
        </p>
      )}
    </div>
  );
}

function Result({ state }: { state: DraftState }) {
  return (
    <>
      <p
        role="alert"
        className={
          state?.error ? "rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm font-medium text-danger" : "sr-only"
        }
      >
        {state?.error}
      </p>
      <p role="status" className={state?.savedAt ? "text-sm text-notice-ink" : "sr-only"}>
        {state?.savedAt && (
          <>
            <span className="font-semibold text-verified">Saved at {formatTime(state.savedAt)}.</span>{" "}
            {state.missing?.length
              ? `Still to fill in (${state.missing.length}): ${state.missing.join(", ")}.`
              : "Every required field is filled in. You can submit it for review."}
          </>
        )}
      </p>
    </>
  );
}
