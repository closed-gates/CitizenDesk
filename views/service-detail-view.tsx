// VIEW: full details for one government service.
import Link from "next/link";
import type { ServiceDetailData } from "@/controllers/directory";
import { AppHeader } from "./app-header";
import { VerificationBadge } from "./verification-badge";

export function ServiceDetailView({ viewer, service, related, hasWalkthrough, formGuide }: ServiceDetailData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/directory" />
      <main className="page-main">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-secondary">
          <Link href="/directory" className="hover:text-ink">
            Directory
          </Link>
          <span aria-hidden>›</span>
          <Link href={`/directory/search?category=${service.category}`} className="capitalize hover:text-ink">
            {service.category}
          </Link>
          <span aria-hidden>›</span>
          <span className="text-label" aria-current="page">
            {service.name}
          </span>
        </nav>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main column */}
          <div>
            <span className="inline-block rounded-full border border-line-choice bg-accent-surface px-3 py-0.5 text-xs capitalize text-label">
              {service.category}
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{service.name}</h1>
            <p className="mt-1 text-sm text-secondary">{service.agency}</p>

            <div className="mt-3">
              <VerificationBadge verifiedAt={service.verifiedAt} />
            </div>

            {/* Summary */}
            <section className="panel mt-6 p-6">
              <h2 className="text-base font-semibold text-heading">About this service</h2>
              <p className="mt-2 text-sm leading-relaxed text-notice-ink">{service.summary}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link className="btn btn-primary" href={`/forms/${service.slug}`}>Open application form</Link>
                <Link className="btn btn-secondary" href={`/checklist/${service.slug}`}>View document checklist</Link>
                {formGuide && (
                  <Link className="btn btn-secondary" href={`/form-guides/${formGuide.slug}`}>
                    Form guide
                  </Link>
                )}
                <Link className="btn btn-secondary" href={`/offices?service=${service.slug}`}>Find an office</Link>
                <Link className="btn btn-secondary" href={`/help?service=${service.slug}`}>Service FAQs</Link>
              </div>
              {hasWalkthrough && (
                <p className="mt-4">
                  <Link
                    href={`/walkthrough/${service.slug}`}
                    className="text-sm font-semibold text-primary underline underline-offset-4"
                  >
                    Open the step-by-step walkthrough →
                  </Link>
                </p>
              )}
            </section>

            {/* Official sources */}
            {(service.sourceLinks.length > 0 || service.sourceUrl) && (
              <section className="panel mt-4 p-6">
                <h2 className="text-base font-semibold text-heading">Official sources</h2>
                <ul className="mt-3 divide-y divide-line-item">
                  {service.sourceLinks.map((link) => (
                    <li key={link.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="mt-0.5 shrink-0 text-secondary">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                          <path
                            d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h10a1 1 0 001-1v-3M9 2h5m0 0v5m0-5L7 10"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <div>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {link.label}
                        </a>
                        <p className="text-xs text-secondary">{link.domain}</p>
                      </div>
                    </li>
                  ))}
                  {service.sourceLinks.length === 0 && (
                    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="mt-0.5 shrink-0 text-secondary" aria-hidden>
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                          <path
                            d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h10a1 1 0 001-1v-3M9 2h5m0 0v5m0-5L7 10"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <div>
                        <a
                          href={service.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          Official page
                        </a>
                        <p className="text-xs text-secondary">{new URL(service.sourceUrl).hostname.replace("www.", "")}</p>
                      </div>
                    </li>
                  )}
                </ul>
              </section>
            )}

          </div>

          {/* Sidebar: related services */}
          {related.length > 0 && (
            <aside>
              <div className="panel p-5">
                <h2 className="text-sm font-semibold text-heading">Related services</h2>
                <ul className="mt-3 divide-y divide-line-item">
                  {related.map((r) => (
                    <li key={r.slug}>
                      <Link
                        href={`/directory/${r.slug}`}
                        className="flex flex-col gap-0.5 py-3 transition-colors hover:text-primary first:pt-0 last:pb-0"
                      >
                        <span className="text-sm font-medium text-heading hover:text-primary">{r.name}</span>
                        <span className="text-xs text-secondary">{r.agency}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
