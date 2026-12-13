"use client";
// VIEW: admin management for Form Guides (create, edit, publish/unpublish, delete).
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  deleteFormGuideAction,
  saveFormGuideAction,
  toggleFormGuideStatusAction,
} from "@/controllers/form-guide-actions";
import type { FormGuideManageData } from "@/controllers/form-guides";
import type { DraftState } from "@/controllers/types";
import type { FormGuideField } from "@/models/form-guide-rules";
import { AppHeader } from "./app-header";
import { SelectOrCustomField, type SelectOption } from "./select-or-custom-field";

function isoDay(value: Date | string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function emptyField(index: number): FormGuideField {
  return {
    id: `field-${Date.now()}-${index}`,
    sectionTitle: "",
    fieldLabel: "",
    plainExplanation: "",
    sampleExample: "",
    commonMistake: "",
    requiredNote: "",
  };
}

export function FormGuideManageView({
  viewer,
  editing,
  editingGuide,
  saved,
  guides,
  services,
}: FormGuideManageData) {
  const [state, formAction, pending] = useActionState<DraftState, FormData>(saveFormGuideAction, null);
  const [fields, setFields] = useState<FormGuideField[]>(
    editingGuide?.sampleFields.length ? editingGuide.sampleFields : [emptyField(1)],
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function updateField(index: number, patch: Partial<FormGuideField>) {
    setFields((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function addField() {
    setFields((prev) => [...prev, emptyField(prev.length + 1)]);
  }

  function removeField(index: number) {
    setFields((prev) => prev.filter((_, i) => i !== index));
  }

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/form-guides" />
      <main className="page-main">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/form-guides" className="text-sm font-semibold text-primary underline underline-offset-4">
              ← Public Form Guides
            </Link>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Manage form guides</h1>
            <p className="page-lead">
              Create, edit, publish, or withdraw annotated form guides and official blank form links.
            </p>
          </div>
          {!editing ? (
            <Link href="/form-guides/manage?add=1" className="btn btn-primary">
              Add form guide
            </Link>
          ) : (
            <Link href="/form-guides/manage" className="btn btn-secondary">
              Back to all guides
            </Link>
          )}
        </div>

        {saved && !editing && (
          <div aria-live="polite" className="mt-6 rounded-2xl border border-line-protect bg-notice px-4 py-3 text-sm text-strong">
            Form guide <strong>{saved}</strong> was saved.{" "}
            <Link href={`/form-guides/${saved}`} className="font-semibold text-primary underline underline-offset-4">
              View public page (if published)
            </Link>
          </div>
        )}

        {editing ? (
          <form action={formAction} className="panel mt-8 space-y-6 p-5 sm:p-6">
            {editingGuide && <input type="hidden" name="id" value={editingGuide.id} />}
            <input type="hidden" name="sampleFields" value={JSON.stringify(fields)} />

            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line-divider pb-4">
              <h2 className="text-xl font-bold text-heading">
                {editingGuide ? `Edit: ${editingGuide.title}` : "New form guide"}
              </h2>
              <span className="text-xs text-secondary">Drafts are hidden from the public until published.</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field-label">
                Guide title
                <input
                  className="field-input mt-1"
                  name="title"
                  defaultValue={editingGuide?.title ?? ""}
                  required
                  minLength={3}
                  maxLength={160}
                  placeholder="e.g. e-Passport Application Form Guide"
                />
              </label>
              <label className="field-label">
                URL slug
                <input
                  className="field-input mt-1"
                  name="slug"
                  defaultValue={editingGuide?.slug ?? ""}
                  placeholder="Leave blank to generate from title"
                />
              </label>
              <SelectOrCustomField
                key={`guide-service-${editingGuide?.id ?? "new"}`}
                id="guide-service"
                label="Linked government service"
                selectName="serviceSlug"
                options={[
                  { value: "", label: "None (standalone guide)" },
                  ...services.map(
                    (s): SelectOption => ({
                      value: s.slug,
                      label: `${s.name}${s.archived ? " (Withdrawn)" : ""}`,
                    }),
                  ),
                  { value: "__OTHER__", label: "Others" },
                ]}
                otherValue="__OTHER__"
                fallbackValue=""
                initialValue={
                  editingGuide?.serviceSlug
                    ? editingGuide.serviceSlug
                    : editingGuide?.customService
                      ? "__OTHER__"
                      : ""
                }
                initialCustomValue={editingGuide?.customService ?? ""}
                customInputName="customService"
                customAriaLabel="Custom service name"
                customPlaceholder="Type service name"
                maxLength={160}
              />
              <label className="field-label">
                Publish status
                <select className="field-input mt-1" name="status" defaultValue={editingGuide?.status ?? "DRAFT"}>
                  <option value="DRAFT">Draft (hidden from public)</option>
                  <option value="PUBLISHED">Published (visible publicly)</option>
                </select>
              </label>
              <label className="field-label sm:col-span-2">
                Plain-language summary
                <textarea
                  className="field-input mt-1"
                  name="summary"
                  rows={3}
                  defaultValue={editingGuide?.summary ?? ""}
                  required
                  minLength={10}
                  maxLength={600}
                />
              </label>
            </div>

            <fieldset className="space-y-4 rounded-2xl border border-line bg-protect p-4 sm:p-5">
              <legend className="px-2 text-sm font-bold text-heading">Official blank form & provenance</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="field-label">
                  Official blank form URL (optional)
                  <input
                    className="field-input mt-1"
                    type="url"
                    name="blankFormUrl"
                    defaultValue={editingGuide?.blankFormUrl ?? ""}
                    placeholder="https://..."
                  />
                </label>
                <label className="field-label">
                  Blank form button label
                  <input
                    className="field-input mt-1"
                    name="blankFormLabel"
                    defaultValue={editingGuide?.blankFormLabel ?? ""}
                    maxLength={140}
                    placeholder="e.g. Download official DIP form (PDF)"
                  />
                </label>
                <label className="field-label sm:col-span-2">
                  Blank form note (optional)
                  <input
                    className="field-input mt-1"
                    name="blankFormNote"
                    defaultValue={editingGuide?.blankFormNote ?? ""}
                    maxLength={500}
                    placeholder="e.g. Print on A4 paper or apply online via the official portal."
                  />
                </label>
                <label className="field-label">
                  Source agency
                  <input
                    className="field-input mt-1"
                    name="sourceAgency"
                    defaultValue={editingGuide?.sourceAgency ?? ""}
                    maxLength={160}
                    placeholder="e.g. Department of Immigration and Passports"
                  />
                </label>
                <label className="field-label">
                  Official source URL
                  <input
                    className="field-input mt-1"
                    type="url"
                    name="sourceUrl"
                    defaultValue={editingGuide?.sourceUrl ?? ""}
                    placeholder="https://..."
                  />
                </label>
                <label className="field-label">
                  Form version (if known)
                  <input
                    className="field-input mt-1"
                    name="formVersion"
                    defaultValue={editingGuide?.formVersion ?? ""}
                    maxLength={80}
                    placeholder="e.g. Form 2 (Rev. 2024)"
                  />
                </label>
                <label className="field-label">
                  Last reviewed date
                  <input
                    className="field-input mt-1"
                    type="date"
                    name="lastReviewedAt"
                    defaultValue={isoDay(editingGuide?.lastReviewedAt ?? null)}
                  />
                </label>
              </div>
            </fieldset>

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-heading">Annotated sample form fields</h3>
                  <p className="text-xs text-secondary">
                    Explain each field in plain language. Clearly mark sample values as illustrative examples only.
                  </p>
                </div>
                <button type="button" onClick={addField} className="btn btn-secondary btn-sm">
                  + Add field row
                </button>
              </div>

              {fields.length === 0 ? (
                <p className="rounded-xl border border-line bg-frame p-4 text-sm text-secondary">
                  No annotated field rows yet. Click “+ Add field row” to add one.
                </p>
              ) : (
                <div className="space-y-4">
                  {fields.map((field, index) => (
                    <div key={field.id} className="rounded-2xl border border-line-choice bg-frame p-4">
                      <div className="flex items-center justify-between gap-2 pb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                          Field {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeField(index)}
                          className="text-xs font-semibold text-danger underline underline-offset-4"
                        >
                          Remove row
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="field-label">
                          Section title
                          <input
                            className="field-input mt-1"
                            value={field.sectionTitle}
                            onChange={(e) => updateField(index, { sectionTitle: e.target.value })}
                            placeholder="e.g. Applicant details"
                          />
                        </label>
                        <label className="field-label">
                          Field label
                          <input
                            className="field-input mt-1"
                            value={field.fieldLabel}
                            onChange={(e) => updateField(index, { fieldLabel: e.target.value })}
                            placeholder="e.g. Full name (English)"
                          />
                        </label>
                        <label className="field-label">
                          Requirement note
                          <input
                            className="field-input mt-1"
                            value={field.requiredNote}
                            onChange={(e) => updateField(index, { requiredNote: e.target.value })}
                            placeholder="e.g. Required / Conditional"
                          />
                        </label>
                        <label className="field-label sm:col-span-3">
                          Plain-language explanation
                          <textarea
                            className="field-input mt-1"
                            rows={2}
                            value={field.plainExplanation}
                            onChange={(e) => updateField(index, { plainExplanation: e.target.value })}
                            placeholder="What this field asks for and how to find it."
                          />
                        </label>
                        <label className="field-label sm:col-span-3">
                          Illustrative sample example (optional)
                          <input
                            className="field-input mt-1"
                            value={field.sampleExample}
                            onChange={(e) => updateField(index, { sampleExample: e.target.value })}
                            placeholder="e.g. Example: Rahim Uddin (illustrative only)"
                          />
                        </label>
                        <label className="field-label sm:col-span-3">
                          Common mistake to avoid (optional)
                          <input
                            className="field-input mt-1"
                            value={field.commonMistake}
                            onChange={(e) => updateField(index, { commonMistake: e.target.value })}
                            placeholder="e.g. Do not abbreviate your given name."
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <label className="field-label">
              General preparation tips (optional)
              <textarea
                className="field-input mt-1"
                name="generalTips"
                rows={3}
                defaultValue={editingGuide?.generalTips ?? ""}
                maxLength={2000}
              />
            </label>

            {state?.error && (
              <p role="alert" className="rounded-xl border border-danger/20 bg-danger-surface px-4 py-3 text-sm text-danger">
                {state.error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? "Saving…" : editingGuide ? "Save changes" : "Create form guide"}
              </button>
              <Link href="/form-guides/manage" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <section className="panel mt-8 p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-heading">All form guides ({guides.length})</h2>
            {guides.length === 0 ? (
              <p className="mt-3 text-sm text-secondary">
                No form guides created yet. Click “Add form guide” to create the first guide.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line-item">
                {guides.map((guide) => (
                  <li key={guide.id} className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            guide.status === "PUBLISHED"
                              ? "border border-line-choice bg-accent-surface text-strong"
                              : "border border-line bg-frame text-secondary"
                          }`}
                        >
                          {guide.status === "PUBLISHED" ? "Published" : "Draft"}
                        </span>
                        {guide.service && (
                          <span className="text-xs text-secondary">
                            Service: {guide.service.name}
                            {guide.service.archived ? " (Withdrawn)" : ""}
                          </span>
                        )}
                        {!guide.service && guide.customService && (
                          <span className="text-xs text-secondary">Service: {guide.customService}</span>
                        )}
                        {!guide.service && !guide.customService && guide.serviceSlug === null && (
                          <span className="text-xs text-secondary">No linked service</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-base font-semibold text-heading">{guide.title}</p>
                      <p className="mt-1 text-sm text-notice-ink">{guide.summary}</p>
                      <p className="mt-1 text-xs text-secondary">
                        Slug: {guide.slug} · {guide.sampleFields.length} fields
                        {guide.lastReviewedAt ? ` · Reviewed ${isoDay(guide.lastReviewedAt)}` : " · Not yet reviewed"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {guide.status === "PUBLISHED" && (
                        <Link href={`/form-guides/${guide.slug}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                      )}
                      <Link href={`/form-guides/manage?edit=${guide.id}`} className="btn btn-secondary btn-sm">
                        Edit
                      </Link>
                      <form action={toggleFormGuideStatusAction}>
                        <input type="hidden" name="id" value={guide.id} />
                        <input
                          type="hidden"
                          name="status"
                          value={guide.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"}
                        />
                        <button type="submit" className="btn btn-secondary btn-sm">
                          {guide.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </button>
                      </form>
                      {confirmDeleteId === guide.id ? (
                        <div className="flex items-center gap-2 rounded-xl border border-danger/20 bg-danger-surface px-2.5 py-1">
                          <span className="text-xs font-semibold text-danger">Delete permanently?</span>
                          <form action={deleteFormGuideAction}>
                            <input type="hidden" name="id" value={guide.id} />
                            <button type="submit" className="btn btn-sm bg-danger text-white">
                              Confirm
                            </button>
                          </form>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="btn btn-secondary btn-sm"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(guide.id)}
                          className="btn btn-secondary btn-sm text-danger"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
