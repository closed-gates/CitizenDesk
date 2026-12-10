import Link from "next/link";
import type { FaqEntry, CitizenQuestion } from "@/models/faq";
import { AppHeader } from "./app-header";
import { CitizenQuestionForm } from "./faq-forms";

export function FaqView({
  viewer, entries, myQuestions, canAsk, canManage,
}: {
  viewer: { name: string; role: "CITIZEN" | "GOV_EMPLOYEE" | "ADMIN" };
  entries: FaqEntry[];
  myQuestions: CitizenQuestion[];
  canAsk: boolean;
  canManage: boolean;
}) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/faq" />
      <main className="page-main">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">Questions, answered</h1>
            <p className="page-lead">Clear answers about using CitizenDesk and applying for services.</p>
          </div>
          {canManage && <Link className="btn btn-secondary" href="/faq/manage">Manage FAQs and questions</Link>}
        </div>

        <section className="mt-8" aria-labelledby="faq-list-heading">
          <h2 id="faq-list-heading" className="text-xl font-bold text-heading">Frequently asked questions</h2>
          {entries.length ? (
            <div className="mt-3 divide-y divide-line-divider border-y border-line-divider">
              {entries.map((entry) => (
                <details key={entry.id} className="group py-4">
                  <summary className="cursor-pointer list-none pr-6 font-semibold text-ink marker:hidden focus-visible:outline-2 focus-visible:outline-focus">
                    <span className="flex items-center justify-between gap-4">
                      {entry.question}<span aria-hidden="true" className="text-xl text-secondary group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="mt-3 max-w-3xl whitespace-pre-wrap leading-7 text-secondary">{entry.answer}</p>
                </details>
              ))}
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-line bg-frame p-5 text-secondary">New answers will appear here as the CitizenDesk team adds them.</p>
          )}
        </section>

        <section className="mt-12 border-t border-line-divider pt-8" aria-labelledby="ask-question-heading">
          <h2 id="ask-question-heading" className="text-2xl font-bold text-heading">Ask your own question</h2>
          <p className="mt-2 max-w-2xl leading-7 text-secondary">Your question and its reply are private to your account. An admin will respond here.</p>
          {canAsk ? (
            <>
              <CitizenQuestionForm />
              <div className="mt-8 space-y-4">
                {myQuestions.map((item) => (
                  <article key={item.id} className="rounded-xl border border-line bg-frame p-5">
                    <h3 className="font-semibold text-ink" data-no-translate>{item.question}</h3>
                    <p className="mt-1 text-sm text-secondary">{item.answeredAt ? "Answered" : "Waiting for an admin reply"}</p>
                    {item.answer && <p className="mt-3 whitespace-pre-wrap border-t border-line-divider pt-3 leading-7 text-ink" data-no-translate>{item.answer}</p>}
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-3 rounded-xl border border-line bg-frame p-5 text-secondary">Citizen accounts can send a private question and see its reply here.</p>
          )}
        </section>
      </main>
    </div>
  );
}
