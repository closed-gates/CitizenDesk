// VIEW: pick the service to build a document checklist for.
import Link from "next/link";
import type { ServiceListData } from "@/controllers/checklist";
import { AppHeader } from "./app-header";

export function ServiceListView({ viewer, services }: ServiceListData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/checklist" />
      <main className="page-main">
        <span className="page-eyebrow">Document checklist</span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Which service are you applying for?</h1>
        <p className="mt-2 max-w-[60ch] text-lg text-muted">
          Answer a few questions and get the exact documents you need to bring, nothing more.
        </p>

        {services.length === 0 ? (
          <p className="panel mt-8 p-5 text-secondary">
            No services are listed yet. When an admin adds one, it appears here.
          </p>
        ) : (
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {services.map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/checklist/${service.slug}`}
                  className="panel flex h-full flex-col p-5 transition-colors duration-150 hover:border-selected hover:bg-selected-surface"
                >
                  <span className="text-sm text-secondary capitalize">{service.category}</span>
                  <span className="mt-1 text-lg font-semibold text-heading">{service.name}</span>
                  <span className="mt-1.5 text-sm text-notice-ink">{service.summary}</span>
                  <span className="mt-4 text-sm font-semibold text-primary">Build my checklist →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
