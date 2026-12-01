// VIEW: the application forms a citizen can prepare.
import Link from "next/link";
import type { FormListData } from "@/controllers/forms";
import { AppHeader } from "./app-header";
import { StatusBadge } from "./status-badge";

export function FormListView({ viewer, forms, canManage }: FormListData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/forms" />
      <main className="page-main">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Application forms</h1>
        <p className="mt-2 max-w-[62ch] text-lg text-muted">
          Fill in your application and submit it. An employee of the department checks it and tells you what happens
          next.
        </p>

        {canManage && <Link className="btn btn-secondary mt-4" href="/forms/manage">Manage services and forms</Link>}
        {!forms.length && <p className="mt-6">Published service forms will appear here.</p>}
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {forms.map((form) => (
            <li key={form.slug}>
              <Link
                href={`/forms/${form.slug}`}
                className="panel flex h-full flex-col p-5 transition-colors duration-150 hover:border-selected hover:bg-selected-surface"
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-lg font-semibold text-heading">{form.title}</span>
                  {form.status && <StatusBadge status={form.status} />}
                </span>
                <span className="mt-1.5 text-sm text-notice-ink">{form.summary}</span>
                <span className="mt-3 text-sm text-secondary">
                  {form.official ? "Based on the official form" : "Based on a published guide, not the official form"}
                </span>
                <span className="mt-auto pt-4 text-sm font-semibold text-primary">
                  {form.status && form.status !== "DRAFT" ? "Open →" : form.status ? "Continue →" : "Start →"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
