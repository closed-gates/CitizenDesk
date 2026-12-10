// VIEW: one service's questionnaire and the checklist it produces.
import Link from "next/link";
import type { ChecklistData } from "@/controllers/checklist";
import { AppHeader } from "./app-header";
import { ChecklistForm } from "./checklist-form";

export function ChecklistView({
  viewer,
  service,
  documentsSource,
  questions,
  canSave,
  savedAnswers,
  savedCheckedKeys,
  savedItems,
  rules,
  savedCount,
}: ChecklistData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/checklist" />
      <main className="page-main">
        <Link href="/checklist" className="text-sm font-semibold text-primary underline underline-offset-4">
          ← All services
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{service.name}</h1>
        <p className="mt-2 max-w-[65ch] text-lg text-muted">{service.summary}</p>
        <p className="mt-3 max-w-[75ch] text-sm text-secondary">
          Documents follow{" "}
          <a
            href={documentsSource.url}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline underline-offset-4"
          >
            {documentsSource.label}
          </a>
          .{!documentsSource.official && " This is not an official government source; check the official portal too."}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          <Link
            href={`/forms/${service.slug}`}
            className="text-sm font-semibold text-primary underline underline-offset-4"
          >
            Fill in the application form and upload these documents →
          </Link>
          <Link
            href={`/help?service=${service.slug}`}
            className="text-sm font-semibold text-primary underline underline-offset-4"
          >
            Read service &amp; document FAQs →
          </Link>
        </p>
        {!canSave && (
          <p className="mt-6 rounded-xl bg-notice px-4 py-3 text-sm text-notice-ink">
            You are previewing this checklist as a citizen would see it. Only citizen accounts can save checklists.
          </p>
        )}

        <ChecklistForm
          key={savedAnswers ? "saved" : "unsaved"}
          serviceSlug={service.slug}
          canSave={canSave}
          questions={questions}
          savedAnswers={savedAnswers}
          savedCheckedKeys={savedCheckedKeys}
          initial={savedItems ? { items: savedItems, checkedKeys: savedCheckedKeys, saved: true } : null}
        />

        {rules && <RulesPanel rules={rules} savedCount={savedCount} />}
      </main>
    </div>
  );
}

// Approved employees and admins: every requirement with the answers that make it apply.
function RulesPanel({ rules, savedCount }: { rules: NonNullable<ChecklistData["rules"]>; savedCount: number | null }) {
  return (
    <section className="panel mt-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">All documents and when they apply</h2>
        {savedCount !== null && (
          <p className="text-sm text-secondary">
            Saved by <span className="font-semibold text-ink tabular-nums">{savedCount}</span>{" "}
            {savedCount === 1 ? "citizen" : "citizens"}
          </p>
        )}
      </div>
      <p className="mt-1 text-sm text-secondary">
        These come from the application form, so citizens upload exactly this list when they apply.
      </p>
      <table className="mt-4 w-full text-left text-sm">
        <thead>
          <tr className="text-secondary">
            <th scope="col" className="pb-2 font-normal">
              Document
            </th>
            <th scope="col" className="pb-2 font-normal">
              Applies when
            </th>
          </tr>
        </thead>
        <tbody>
          {rules.map((rule) => (
            <tr key={rule.id} className="border-t border-line-item align-top">
              <td className="py-2.5 pr-4">
                <span className="font-medium text-ink">{rule.name}</span>
                {rule.detail && <span className="block text-secondary">{rule.detail}</span>}
              </td>
              <td className="py-2.5 text-item">
                {rule.appliesWhen}
                {!rule.required && <span className="block text-secondary">Optional</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
