// VIEW: single Form Guide page with official blank form links, source provenance, and annotated sample fields.
import Link from "next/link";
import type { FormGuideDetailData } from "@/controllers/form-guides";
import type { FormGuideField } from "@/models/form-guide-rules";
import { AppHeader, PublicHeader } from "./app-header";
import { PrintButton } from "./print-button";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(date);

function groupFieldsBySection(fields: FormGuideField[]) {
  const groups: { title: string; items: FormGuideField[] }[] = [];
  for (const field of fields) {
    const title = field.sectionTitle || "Form fields";
    const existing = groups.find((g) => g.title === title);
    if (existing) existing.items.push(field);
    else groups.push({ title, items: [field] });
  }
  return groups;
}

export function FormGuideDetailView({ viewer, canManage, guide }: FormGuideDetailData) {
  const sections = groupFieldsBySection(guide.sampleFields);
  const serviceActive = Boolean(guide.service && !guide.service.archived);

  return (
    <div className="page-shell">
      <div className="print:hidden">
        {viewer ? (
          <AppHeader name={viewer.name} role={viewer.role} current="/form-guides" />
        ) : (
          <PublicHeader current="/form-guides" />
        )}
      </div>

      <main className="mx-auto max-w-[960px] px-4 pt-8 pb-16 print:max-w-none print:px-0 print:py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link href="/form-guides" className="text-sm font-semibold text-primary underline underline-offset-4">
            ← All form guides
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <PrintButton />
            {canManage && (
              <Link href={`/form-guides/manage?edit=${guide.id}`} className="btn btn-secondary btn-sm">
                Edit guide
              </Link>
            )}
          </div>
        </div>

        <header className="mt-5">
          <span className="page-eyebrow">Form guide</span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{guide.title}</h1>
          <p className="page-lead">{guide.summary}</p>
        </header>

        {/* Service connection and withdrawn/deleted service handling */}
        {guide.service ? (
          guide.service.archived ? (
            <section className="mt-6 rounded-2xl border border-line-protect bg-protect p-5 print:border-line">
              <h2 className="text-base font-semibold text-heading">Linked service withdrawn</h2>
              <p className="mt-1 text-sm text-notice-ink">
                The service <strong>{guide.service.name}</strong> has been withdrawn from active applications. This guide
                remains available for reference.
              </p>
            </section>
          ) : viewer?.role !== "ADMIN" && viewer?.role !== "CITIZEN" ? (
            <section className="panel mt-6 p-5 print:hidden">
              <h2 className="text-base font-semibold text-heading">Related service and tools</h2>
              <p className="mt-1 text-sm text-secondary">
                Required documents and conditional rules are maintained on the service’s checklist and form so they
                never disagree.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {guide.service.hasForm && (
                  <Link href={`/forms/${guide.service.slug}`} className="btn btn-primary">
                    Open CitizenDesk form
                  </Link>
                )}
                <Link href={`/directory/${guide.service.slug}`} className="btn btn-secondary">
                  Service details
                </Link>
                {guide.service.hasForm && (
                  <Link href={`/checklist/${guide.service.slug}`} className="btn btn-secondary">
                    Document checklist
                  </Link>
                )}
                <Link href={`/help?service=${guide.service.slug}`} className="btn btn-secondary">
                  Service FAQs
                </Link>
              </div>
            </section>
          ) : null
        ) : guide.customService ? (
          <section className="mt-6 rounded-2xl border border-line bg-frame p-4 text-sm text-secondary print:hidden">
            Service: <strong className="text-heading">{guide.customService}</strong>
          </section>
        ) : guide.serviceSlug === null ? (
          <section className="mt-6 rounded-2xl border border-line bg-frame p-4 text-sm text-secondary print:hidden">
            This guide is not linked to an active CitizenDesk application form.{" "}
            <Link href="/help" className="font-semibold text-primary underline underline-offset-4">
              Browse Help Center
            </Link>
            .
          </section>
        ) : null}

        {/* Official source & blank form */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <section className="panel p-5">
            <span className="inline-block rounded-full border border-line-choice bg-accent-surface px-2.5 py-0.5 text-xs font-semibold text-label">
              Official document
            </span>
            <h2 className="mt-3 text-lg font-semibold text-heading">Official blank form</h2>
            {guide.blankFormUrl ? (
              <div className="mt-2 space-y-3">
                <p className="text-sm text-notice-ink">
                  Download or open the official blank form from the issuing authority.
                </p>
                <a
                  href={guide.blankFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm print:hidden"
                >
                  {guide.blankFormLabel || "Download official blank form"}
                </a>
                <p className="hidden text-xs text-secondary print:block">
                  Official blank form URL: {guide.blankFormUrl}
                </p>
                {guide.blankFormNote && <p className="text-xs text-secondary">{guide.blankFormNote}</p>}
              </div>
            ) : (
              <div className="mt-2 space-y-3">
                <p className="text-sm text-secondary">
                  No official blank form file is linked for this service yet. Check the official source link or apply
                  through the service’s portal.
                </p>
                {serviceActive && guide.service?.hasForm && (
                  <Link href={`/forms/${guide.service.slug}`} className="btn btn-primary btn-sm print:hidden">
                    Open Form
                  </Link>
                )}
              </div>
            )}
          </section>

          <section className="panel p-5">
            <span className="inline-block rounded-full border border-line-choice bg-frame px-2.5 py-0.5 text-xs font-semibold text-secondary">
              Provenance
            </span>
            <h2 className="mt-3 text-lg font-semibold text-heading">Source and review status</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-xs font-semibold text-secondary">Source agency</dt>
                <dd className="text-ink">{guide.sourceAgency || guide.service?.agency || "Not yet recorded"}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-secondary">Official source</dt>
                <dd>
                  {guide.sourceUrl ? (
                    <a
                      href={guide.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline underline-offset-4 break-all"
                    >
                      {guide.sourceUrl}
                    </a>
                  ) : serviceActive && guide.service?.sourceUrl ? (
                    <a
                      href={guide.service.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline underline-offset-4 break-all"
                    >
                      {guide.service.sourceUrl}
                    </a>
                  ) : (
                    <span className="text-secondary">Not yet recorded</span>
                  )}
                </dd>
              </div>
              <div className="flex flex-wrap gap-6">
                <div>
                  <dt className="text-xs font-semibold text-secondary">Form version</dt>
                  <dd className="text-ink">{guide.formVersion || "Not specified"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-secondary">Last reviewed</dt>
                  <dd className="text-ink">
                    {guide.lastReviewedAt ? formatDate(guide.lastReviewedAt) : "Not yet reviewed"}
                  </dd>
                </div>
              </div>
            </dl>
          </section>
        </div>

        {/* Explanatory sample form notice */}
        <section aria-labelledby="sample-form-heading" className="mt-8">
          <div className="rounded-2xl border border-danger/30 bg-danger-surface p-4 sm:p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-danger">
              Explanatory example only — not an official government form
            </p>
            <h2 id="sample-form-heading" className="mt-1 text-xl font-bold text-danger">
              Annotated sample form fields
            </h2>
            <p className="mt-1 text-sm text-ink">
              Use the notes below to understand what each field asks for and avoid common errors. Sample entries are
              illustrative examples only—always enter your own accurate details on the official or CitizenDesk form.
            </p>
          </div>

          {sections.length === 0 ? (
            <div className="panel mt-4 p-5 text-sm text-secondary">
              No annotated sample fields have been added to this guide yet.
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              {sections.map((section) => (
                <section key={section.title} className="panel p-5 sm:p-6 print:break-inside-avoid">
                  <h3 className="border-b border-line-divider pb-3 text-lg font-semibold text-heading">
                    {section.title}
                  </h3>
                  <ul className="mt-4 divide-y divide-line-item">
                    {section.items.map((field) => (
                      <li key={field.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-base font-semibold text-ink">{field.fieldLabel}</h4>
                          {field.requiredNote && (
                            <span className="rounded-full border border-line-choice bg-frame px-2.5 py-0.5 text-xs text-secondary">
                              {field.requiredNote}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-notice-ink">{field.plainExplanation}</p>
                        {(field.sampleExample || field.commonMistake) && (
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            {field.sampleExample && (
                              <div className="rounded-xl border border-line-choice bg-selected-surface p-3">
                                <p className="text-xs font-semibold text-strong">Sample example (illustrative only)</p>
                                <p className="mt-1 text-sm text-ink">{field.sampleExample}</p>
                              </div>
                            )}
                            {field.commonMistake && (
                              <div className="rounded-xl border border-danger/20 bg-danger-surface p-3">
                                <p className="text-xs font-semibold text-danger">Common mistake to avoid</p>
                                <p className="mt-1 text-sm text-ink">{field.commonMistake}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>

        {guide.generalTips && (
          <section className="panel mt-6 p-5 sm:p-6 print:break-inside-avoid">
            <h2 className="text-lg font-semibold text-heading">General preparation tips</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-notice-ink">{guide.generalTips}</p>
          </section>
        )}
      </main>
    </div>
  );
}
