// VIEW: searchable, database-backed FAQ and Help Center.
import Link from "next/link";
import type { HelpCenterData } from "@/controllers/help";
import { AppHeader, PublicHeader } from "./app-header";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(date);

const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

function renderAnswerWithLinks(answer: string) {
  const parts = answer.split(URL_RE);
  return parts.map((part, index) => {
    if (!part.startsWith("http://") && !part.startsWith("https://")) {
      return <span key={index}>{part}</span>;
    }
    const cleanUrl = part.replace(/[.,;!?)]+$/, "");
    const trailing = part.slice(cleanUrl.length);
    return (
      <span key={index}>
        <a
          href={cleanUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-4 break-all"
        >
          {cleanUrl}
        </a>
        {trailing}
      </span>
    );
  });
}

export function HelpCenterView({
  viewer,
  canManage,
  q,
  topic,
  serviceSlug,
  topics,
  services,
  faqs,
}: HelpCenterData) {
  const topicLabelMap = new Map<string, string>(topics.map((t) => [t.value, t.label]));
  const activeServiceName = serviceSlug ? services.find((s) => s.slug === serviceSlug)?.name ?? serviceSlug : null;

  return (
    <div className="page-shell">
      {viewer ? (
        <AppHeader name={viewer.name} role={viewer.role} current="/help" />
      ) : (
        <PublicHeader current="/help" />
      )}
      <main className="page-main">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="page-eyebrow">Help center</span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Frequently asked questions</h1>
            <p className="page-lead">
              Answers about using CitizenDesk and preparing for government services, with official sources and review
              dates.
            </p>
          </div>
          {canManage && (
            <Link href="/help/manage" className="btn btn-primary">
              Manage Help Center
            </Link>
          )}
        </div>

        {(q || topic || activeServiceName) && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-frame px-4 py-3 text-sm text-secondary">
            <span>
              Showing FAQs
              {activeServiceName ? ` for ${activeServiceName}` : ""}
              {topic ? ` in ${topicLabelMap.get(topic) ?? topic}` : ""}
              {q ? ` matching “${q}”` : ""}
            </span>
            <Link href="/help" className="font-semibold text-primary underline underline-offset-4">
              Show all FAQs
            </Link>
          </div>
        )}

        {/* Questions and answers */}
        {faqs.length === 0 ? (
          <div className="panel mt-8 p-6">
            <h2 className="text-lg font-semibold text-heading">No matching questions found</h2>
            <p className="mt-2 text-sm text-secondary">
              {q || topic || serviceSlug
                ? "No published FAQs matched this filter. Try viewing all FAQs."
                : "Published Help Center questions will appear here once an admin adds and publishes them."}
            </p>
          </div>
        ) : (
          <ul className="mt-8 space-y-3">
            {faqs.map((faq) => (
              <li key={faq.id} id={faq.slug} className="panel overflow-hidden">
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 transition-colors hover:bg-hover/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus sm:p-6 [&::-webkit-details-marker]:hidden">
                    <h2 className="min-w-0 text-lg font-bold text-heading">{faq.question}</h2>
                    <span
                      aria-hidden="true"
                      className="shrink-0 rounded-full border border-line-choice bg-frame p-2 text-nav transition-transform duration-150 group-open:rotate-180"
                    >
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M4 6l4 4 4-4"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </summary>

                  <div className="border-t border-line-item px-5 pt-4 pb-5 sm:px-6 sm:pb-6">
                    <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
                      {renderAnswerWithLinks(faq.answer)}
                    </p>

                    {faq.dependsOnCircumstances && (
                      <div className="mt-4 rounded-xl border border-line-protect bg-notice px-4 py-3 text-sm text-notice-ink">
                        <p className="font-semibold text-strong">Depends on your circumstances or may change</p>
                        <p className="mt-0.5">
                          {faq.circumstanceNote ||
                            "Rules, fees, or timelines can vary by your situation and may be updated by the issuing agency."}
                        </p>
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-item pt-3 text-xs text-secondary">
                      <div className="flex flex-wrap items-center gap-4">
                        {faq.citizendeskPath && (
                          <Link
                            href={faq.citizendeskPath}
                            className="font-semibold text-primary underline underline-offset-4"
                          >
                            {faq.citizendeskLabel || `Open ${faq.citizendeskPath}`} →
                          </Link>
                        )}
                        {faq.service && !faq.service.archived ? (
                          <Link
                            href={`/directory/${faq.service.slug}`}
                            className="font-semibold text-primary underline underline-offset-4"
                          >
                            View service details →
                          </Link>
                        ) : faq.customService ? (
                          <span>Service: {faq.customService}</span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {faq.sourceAgency && <span>Source: {faq.sourceAgency}</span>}
                        {faq.sourceUrl && (
                          <a
                            href={faq.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-primary underline underline-offset-4"
                          >
                            Official source
                          </a>
                        )}
                        {faq.lastReviewedAt ? (
                          <span>Reviewed {formatDate(faq.lastReviewedAt)}</span>
                        ) : faq.topic === "GOVERNMENT_SERVICES" ? (
                          <span>Review date not yet recorded</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
