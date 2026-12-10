// VIEW: the frame around the log-in and sign-up forms.
import { Logo } from "./logo";
import { LanguageToggle } from "./language-toggle";

// The four questions CitizenDesk answers, from the project overview.
const QUESTIONS = [
  ["What do I need?", "A document checklist built from your own answers."],
  ["What will it cost?", "Official fees, itemised, so nobody can overcharge you."],
  ["Where do I go?", "The right office, its hours and the route there."],
  ["What happens next?", "Every stage of your application, and reminders before deadlines."],
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center p-4 sm:p-8">
      <div className="fixed top-4 right-4 z-50"><LanguageToggle /></div>
      <div className="grid w-full max-w-[1040px] rounded-[28px] bg-frame p-3 shadow-frame lg:grid-cols-[1fr_minmax(0,420px)]">
        <div className="px-5 py-8 sm:px-10 sm:py-10">
          <Logo className="text-brand" />
          <div className="mt-10 max-w-[400px]">{children}</div>
        </div>

        <aside className="timeline-card rounded-2xl px-6 py-8 sm:px-9 sm:py-10">
          <h2 className="text-2xl leading-tight font-bold text-white">One desk for every government service.</h2>
          <p className="mt-3 text-timeline-detail">
            No middlemen, no guessing. CitizenDesk answers four questions for any service.
          </p>
          <ol className="mt-9">
            {QUESTIONS.map(([question, detail], i) => (
              <li key={question} className="relative flex gap-4 pb-7 last:pb-0">
                {i < QUESTIONS.length - 1 && (
                  <span className="absolute top-7 bottom-0 left-[13px] w-px bg-white/25" aria-hidden="true" />
                )}
                <span
                  className="mt-0.5 flex size-[27px] shrink-0 items-center justify-center rounded-full bg-white/[0.13]"
                  aria-hidden="true"
                >
                  <span className="size-2 rounded-full bg-timeline-eyebrow" />
                </span>
                <div>
                  <p className="font-semibold text-white">{question}</p>
                  <p className="mt-0.5 text-sm text-timeline-detail">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </main>
  );
}
