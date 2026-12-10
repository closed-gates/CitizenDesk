import Link from "next/link";
import type { AdminCitizenQuestion, FaqEntry } from "@/models/faq";
import { deleteFaqAction } from "@/controllers/faq-actions";
import { AppHeader } from "./app-header";
import { CitizenAnswerForm, FaqEditor } from "./faq-forms";

export function FaqManageView({
  viewer, entries, questions,
}: {
  viewer: { name: string; role: "CITIZEN" | "GOV_EMPLOYEE" | "ADMIN" };
  entries: FaqEntry[];
  questions: AdminCitizenQuestion[];
}) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/faq" />
      <main className="page-main">
        <Link href="/faq" className="text-sm font-semibold text-secondary hover:text-ink">← Back to FAQs</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-heading">Manage FAQs and questions</h1>
        <section className="mt-8" aria-labelledby="faq-manage-heading">
          <h2 id="faq-manage-heading" className="text-xl font-bold text-heading">FAQ entries</h2>
          <div className="mt-4 space-y-5">
            <article className="panel"><h3 className="mb-4 font-bold text-heading">Add an FAQ</h3><FaqEditor /></article>
            {entries.map((entry) => (
              <article key={entry.id} className="panel">
                <FaqEditor id={entry.id} question={entry.question} answer={entry.answer} status={entry.status} />
                <form action={deleteFaqAction} className="mt-3">
                  <input type="hidden" name="id" value={entry.id} />
                  <button className="btn btn-secondary btn-sm" type="submit">Delete FAQ</button>
                </form>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-12 border-t border-line-divider pt-8" aria-labelledby="citizen-questions-heading">
          <h2 id="citizen-questions-heading" className="text-xl font-bold text-heading">Private citizen questions</h2>
          <div className="mt-4 divide-y divide-line-divider">
            {questions.length ? questions.map((item) => (
              <article key={item.id} className="py-5">
                <p className="text-sm font-semibold text-secondary" data-no-translate>{item.citizenName}{item.citizenEmail ? ` · ${item.citizenEmail}` : ""}</p>
                <p className="mt-2 whitespace-pre-wrap font-semibold text-ink" data-no-translate>{item.question}</p>
                <p className="mt-1 text-sm text-secondary">{item.answeredAt ? "Answered" : "Needs a reply"}</p>
                <CitizenAnswerForm id={item.id} answer={item.answer ?? ""} />
              </article>
            )) : <p className="py-5 text-secondary">Citizen questions will appear here when someone sends one.</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
