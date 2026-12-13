import Link from "next/link";
import { AppHeader } from "./app-header";
import { TrackedDocumentForm } from "./tracked-document-form";

type TrackableService = {
  slug: string;
  name: string;
  summary: string;
  validity: string;
  reminders: string;
};

export function TrackedDocumentsView({
  name,
  services,
  today,
  notice,
}: {
  name: string;
  services: TrackableService[];
  today: string;
  notice?: string;
}) {
  return (
    <div className="page-shell">
      <AppHeader name={name} role="CITIZEN" current="/documents" />
      <main className="page-main space-y-6">
        <header>
          <span className="page-eyebrow">Deadlines</span>
          <h1 className="text-3xl font-bold tracking-tight">Tracked documents</h1>
          <p className="page-lead">
            Choose a government service already listed on CitizenDesk, or Others if yours is not on the list. Enter the
            issue and expiry dates printed on your document, then save. Your reminder appears on the dashboard under
            Expiry reminders.
          </p>
        </header>

        {notice && (
          <p role="status" className="rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger">
            {notice}
          </p>
        )}

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Save and start a reminder</h2>
          <TrackedDocumentForm services={services} today={today} />
        </section>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Services with expiry deadlines</h2>
          {services.length === 0 ? (
            <p className="mt-3 text-sm text-secondary">
              No listed services are published right now. Choose Others above and type the service name yourself.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line-item">
              {services.map((service) => (
                <li key={service.slug}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 transition-colors hover:bg-hover/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 font-semibold text-heading">{service.name}</span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 rounded-full border border-line-choice bg-frame p-1.5 text-nav transition-transform duration-150 group-open:rotate-180"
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
                    <div className="space-y-2 pb-3 text-sm">
                      <p className="text-secondary">{service.validity}</p>
                      <p className="text-muted">{service.reminders}</p>
                      <Link
                        href={`/forms/${service.slug}`}
                        className="inline-block font-semibold text-primary underline underline-offset-4"
                      >
                        Open service form
                      </Link>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
