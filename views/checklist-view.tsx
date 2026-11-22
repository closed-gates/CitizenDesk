// VIEW: one service's questionnaire and the checklist it produces.
import Link from "next/link";
import type { ChecklistData } from "@/controllers/checklist";
import { AppHeader } from "./app-header";
import { ChecklistForm } from "./checklist-form";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date);

export function ChecklistView({
  viewer,
  service,
  hasForm,
  canSave,
  savedAnswers,
  savedItems,
  rules,
  savedCount,
}: ChecklistData) {
  return (
    <div className="min-h-dvh">
      <AppHeader name={viewer.name} role={viewer.role} current="/checklist" />
      <main className="mx-auto max-w-[1132px] px-4 pt-8 pb-16">
        <Link href="/checklist" className="text-sm font-semibold text-primary underline underline-offset-4">
          ← All services
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{service.name}</h1>
        <p className="mt-2 max-w-[65ch] text-lg text-muted">{service.summary}</p>
        <p className="mt-3 text-sm text-secondary">
          Source:{" "}
          <a
            href={service.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline underline-offset-4"
          >
            {new URL(service.sourceUrl).hostname}
          </a>
          {" · "}
          {service.verifiedAt ? (
            <span className="text-verified">Last verified {formatDate(service.verifiedAt)}</span>
          ) : (
            <span>Not yet verified against the official source</span>
          )}
        </p>

        {hasForm && (
          <p className="mt-3">
            <Link
              href={`/forms/${service.slug}`}
              className="text-sm font-semibold text-primary underline underline-offset-4"
            >
              Fill in the application form →
            </Link>
          </p>
        )}
        {!canSave && (
          <p className="mt-6 rounded-xl bg-notice px-4 py-3 text-sm text-notice-ink">
            You are previewing this checklist as a citizen would see it. Only citizen accounts can save checklists.
          </p>
        )}

        <ChecklistForm
          serviceSlug={service.slug}
          canSave={canSave}
          questions={service.questions}
          savedAnswers={savedAnswers}
          initial={savedItems ? { items: savedItems, saved: true } : null}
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
        <h2 className="text-lg font-semibold">All requirements and when they apply</h2>
        {savedCount !== null && (
          <p className="text-sm text-secondary">
            Saved by <span className="font-semibold text-ink tabular-nums">{savedCount}</span>{" "}
            {savedCount === 1 ? "citizen" : "citizens"}
          </p>
        )}
      </div>
      <p className="mt-1 text-sm text-secondary">
        Changes to these requirements will be proposed by department staff and approved by an admin.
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
              <td className="py-2.5 text-item">{rule.appliesWhen}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
