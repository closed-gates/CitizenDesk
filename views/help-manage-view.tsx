"use client";
// VIEW: admin management for FAQ and Help Center entries.
import Link from "next/link";
import { useActionState, useState } from "react";
import { deleteFaqAction, moveFaqAction, saveFaqAction, toggleFaqStatusAction } from "@/controllers/help-actions";
import type { HelpManageData } from "@/controllers/help";
import type { DraftState } from "@/controllers/types";
import { AppHeader } from "./app-header";

function isoDay(value: Date | string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function TopicAndServiceFields({
  topics,
  services,
  initialTopic,
  initialCustomTopic,
  initialServiceSlug,
  initialCustomService,
}: {
  topics: HelpManageData["topics"];
  services: HelpManageData["services"];
  initialTopic: string;
  initialCustomTopic: string;
  initialServiceSlug: string | null;
  initialCustomService: string;
}) {
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic);
  const [selectedService, setSelectedService] = useState<string>(
    initialServiceSlug ? initialServiceSlug : initialCustomService ? "__OTHER__" : "",
  );

  return (
    <>
      <div className="field-label">
        <label className="block" htmlFor="faq-topic">
          Topic
        </label>
        <select
          id="faq-topic"
          className="field-input mt-1"
          name="topic"
          value={selectedTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          required
        >
          {topics.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        {selectedTopic === "OTHER" && (
          <input
            className="field-input mt-2"
            name="customTopic"
            aria-label="Custom topic"
            defaultValue={initialCustomTopic}
            required
            minLength={2}
            maxLength={120}
            placeholder="Type custom topic"
          />
        )}
      </div>

      <div className="field-label">
        <label className="block" htmlFor="faq-service">
          Related service (optional)
        </label>
        <select
          id="faq-service"
          className="field-input mt-1"
          name="serviceSlug"
          value={selectedService}
          onChange={(e) => setSelectedService(e.target.value)}
        >
          <option value="">General / all services</option>
          {services.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
              {s.archived ? " (Withdrawn)" : ""}
            </option>
          ))}
          <option value="__OTHER__">Others</option>
        </select>
        {selectedService === "__OTHER__" && (
          <input
            className="field-input mt-2"
            name="customService"
            aria-label="Custom related service"
            defaultValue={initialCustomService}
            required
            minLength={2}
            maxLength={160}
            placeholder="Type related service"
          />
        )}
      </div>
    </>
  );
}

export function HelpManageView({
  viewer,
  editing,
  editingFaq,
  saved,
  faqs,
  topics,
  services,
}: HelpManageData) {
  const [state, formAction, pending] = useActionState<DraftState, FormData>(saveFaqAction, null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const topicLabelMap = new Map<string, string>(topics.map((t) => [t.value, t.label]));

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/help" />
      <main className="page-main">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/help" className="text-sm font-semibold text-primary underline underline-offset-4">
              ← Public Help Center
            </Link>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Manage Help Center FAQs</h1>
            <p className="page-lead">
              Create, edit, publish, or remove knowledge base entries for CitizenDesk and government services.
            </p>
          </div>
          {!editing ? (
            <Link href="/help/manage?add=1" className="btn btn-primary">
              Add FAQ entry
            </Link>
          ) : (
            <Link href="/help/manage" className="btn btn-secondary">
              Back to all FAQs
            </Link>
          )}
        </div>

        {saved && !editing && (
          <div aria-live="polite" className="mt-6 rounded-2xl border border-line-protect bg-notice px-4 py-3 text-sm text-strong">
            FAQ entry <strong>{saved}</strong> was saved.{" "}
            <Link href={`/help#${saved}`} className="font-semibold text-primary underline underline-offset-4">
              View in Help Center (if published)
            </Link>
          </div>
        )}

        {editing ? (
          <form action={formAction} className="panel mt-8 space-y-5 p-5 sm:p-6">
            {editingFaq && <input type="hidden" name="id" value={editingFaq.id} />}
            <input type="hidden" name="sortOrder" value={editingFaq?.sortOrder ?? faqs.length} />

            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line-divider pb-4">
              <h2 className="text-xl font-bold text-heading">
                {editingFaq ? "Edit FAQ entry" : "New FAQ entry"}
              </h2>
              <span className="text-xs text-secondary">Drafts are hidden from public search and browsing.</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field-label sm:col-span-2">
                Question
                <input
                  className="field-input mt-1"
                  name="question"
                  defaultValue={editingFaq?.question ?? ""}
                  required
                  minLength={5}
                  maxLength={240}
                  placeholder="e.g. How do I reschedule my document verification visit?"
                />
              </label>

              <label className="field-label">
                URL slug
                <input
                  className="field-input mt-1"
                  name="slug"
                  defaultValue={editingFaq?.slug ?? ""}
                  placeholder="Leave blank to generate from question"
                />
              </label>

              <TopicAndServiceFields
                key={editingFaq?.id ?? "new"}
                topics={topics}
                services={services}
                initialTopic={editingFaq?.topic ?? "USING_CITIZENDESK"}
                initialCustomTopic={editingFaq?.customTopic ?? ""}
                initialServiceSlug={editingFaq?.serviceSlug ?? null}
                initialCustomService={editingFaq?.customService ?? ""}
              />

              <label className="field-label">
                Publish status
                <select className="field-input mt-1" name="status" defaultValue={editingFaq?.status ?? "DRAFT"}>
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                </select>
              </label>

              <label className="field-label sm:col-span-2">
                Answer
                <textarea
                  className="field-input mt-1"
                  name="answer"
                  rows={5}
                  required
                  minLength={10}
                  maxLength={4000}
                  defaultValue={editingFaq?.answer ?? ""}
                  placeholder="Paste full URLs (https://...) if you want them to appear as clickable links."
                />
              </label>
            </div>

            <fieldset className="space-y-3 rounded-2xl border border-line bg-frame p-4 sm:p-5">
              <legend className="px-2 text-sm font-bold text-heading">Circumstance & change notice</legend>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  name="dependsOnCircumstances"
                  defaultChecked={editingFaq?.dependsOnCircumstances ?? false}
                  className="size-4 accent-selected"
                />
                Mark this answer as depending on individual circumstances or subject to change
              </label>
              <label className="field-label">
                Circumstance note (shown in callout when marked)
                <input
                  className="field-input mt-1"
                  name="circumstanceNote"
                  defaultValue={editingFaq?.circumstanceNote ?? ""}
                  maxLength={500}
                  placeholder="e.g. Processing time varies by district and urgency tier."
                />
              </label>
            </fieldset>

            {state?.error && (
              <p role="alert" className="rounded-xl border border-danger/20 bg-danger-surface px-4 py-3 text-sm text-danger">
                {state.error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? "Saving…" : editingFaq ? "Save changes" : "Create FAQ"}
              </button>
              <Link href="/help/manage" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <section className="panel mt-8 p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-heading">All FAQ entries ({faqs.length})</h2>
            {faqs.length === 0 ? (
              <p className="mt-3 text-sm text-secondary">
                No FAQ entries yet. Click “Add FAQ entry” to create the first entry.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line-item">
                {faqs.map((faq, index) => (
                  <li key={faq.id} className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            faq.status === "PUBLISHED"
                              ? "border border-line-choice bg-accent-surface text-strong"
                              : "border border-line bg-frame text-secondary"
                          }`}
                        >
                          {faq.status === "PUBLISHED" ? "Published" : "Draft"}
                        </span>
                        <span className="text-xs text-secondary">
                          {faq.topic === "OTHER" && faq.customTopic
                            ? faq.customTopic
                            : (topicLabelMap.get(faq.topic) ?? faq.topic)}
                        </span>
                        {faq.service ? (
                          <span className="text-xs text-secondary">
                            · {faq.service.name}
                            {faq.service.archived ? " (Withdrawn)" : ""}
                          </span>
                        ) : faq.customService ? (
                          <span className="text-xs text-secondary">· {faq.customService}</span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-base font-semibold text-heading">{faq.question}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-notice-ink">{faq.answer}</p>
                      <p className="mt-1 text-xs text-secondary">
                        Order: {faq.sortOrder}
                        {faq.lastReviewedAt ? ` · Reviewed ${isoDay(faq.lastReviewedAt)}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <form action={moveFaqAction}>
                        <input type="hidden" name="id" value={faq.id} />
                        <input type="hidden" name="direction" value="up" />
                        <button
                          type="submit"
                          className="btn btn-secondary btn-sm"
                          disabled={index === 0}
                          aria-label="Move FAQ up"
                          title="Move up"
                        >
                          ↑
                        </button>
                      </form>
                      <form action={moveFaqAction}>
                        <input type="hidden" name="id" value={faq.id} />
                        <input type="hidden" name="direction" value="down" />
                        <button
                          type="submit"
                          className="btn btn-secondary btn-sm"
                          disabled={index === faqs.length - 1}
                          aria-label="Move FAQ down"
                          title="Move down"
                        >
                          ↓
                        </button>
                      </form>
                      {faq.status === "PUBLISHED" && (
                        <Link href={`/help#${faq.slug}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                      )}
                      <Link href={`/help/manage?edit=${faq.id}`} className="btn btn-secondary btn-sm">
                        Edit
                      </Link>
                      <form action={toggleFaqStatusAction}>
                        <input type="hidden" name="id" value={faq.id} />
                        <input
                          type="hidden"
                          name="status"
                          value={faq.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"}
                        />
                        <button type="submit" className="btn btn-secondary btn-sm">
                          {faq.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </button>
                      </form>
                      {confirmDeleteId === faq.id ? (
                        <div className="flex items-center gap-2 rounded-xl border border-danger/20 bg-danger-surface px-2.5 py-1">
                          <span className="text-xs font-semibold text-danger">Delete permanently?</span>
                          <form action={deleteFaqAction}>
                            <input type="hidden" name="id" value={faq.id} />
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
                          onClick={() => setConfirmDeleteId(faq.id)}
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
