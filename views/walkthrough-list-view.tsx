// VIEW: pick a service that has a step-by-step walkthrough.
import Link from "next/link";
import type { WalkthroughListData } from "@/controllers/walkthrough";
import { AppHeader } from "./app-header";
import { WalkthroughIcon } from "./walkthrough-icons";

export function WalkthroughListView({ viewer, services, canManage }: WalkthroughListData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/walkthrough" />
      <main className="page-main">
        <span className="page-eyebrow">Step-by-step guides</span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Walk through a procedure</h1>
        <p className="page-lead">
          Numbered steps that separate online work from office visits. Tick each phase as you finish it.
        </p>
        {canManage && (
          <Link href="/walkthrough/manage" className="btn btn-secondary mt-6">
            Manage walkthroughs
          </Link>
        )}

        {services.length === 0 ? (
          <p className="panel mt-8 p-8 text-secondary">
            No walkthroughs are published yet. When a guide is added for a service, it appears here.
          </p>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {services.map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/walkthrough/${service.slug}`}
                  className="group panel flex h-full flex-col p-6 transition-colors duration-150 hover:border-selected hover:bg-selected-surface"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-accent-surface text-primary">
                    <WalkthroughIcon name="document" size={21} />
                  </span>
                  <span className="mt-1 text-sm text-secondary capitalize">
                    {service.category} · {service.name}
                  </span>
                  <span className="mt-1 text-lg font-semibold text-heading">{service.title}</span>
                  <span className="mt-1.5 text-sm text-notice-ink">{service.summary}</span>
                  <span className="mt-auto flex items-center justify-between border-t border-line-divider pt-4 text-xs font-semibold text-secondary">
                    {service.stepCount} steps · {service.totalFeeLabel}
                    <span className="inline-flex items-center gap-1 text-primary">
                      Open guide
                      <WalkthroughIcon className="transition-transform group-hover:translate-x-0.5" name="arrow" size={15} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
