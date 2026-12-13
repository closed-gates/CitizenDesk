// VIEW: browsable index of published Form Guides.
import Link from "next/link";
import type { FormGuideIndexData } from "@/controllers/form-guides";
import { AppHeader, PublicHeader } from "./app-header";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(date);

export function FormGuideIndexView({ viewer, canManage, q, category, categories, guides }: FormGuideIndexData) {
  return (
    <div className="page-shell">
      {viewer ? (
        <AppHeader name={viewer.name} role={viewer.role} current="/form-guides" />
      ) : (
        <PublicHeader current="/form-guides" />
      )}
      <main className="page-main">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="page-eyebrow">Form guide</span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Form guides</h1>
            <p className="page-lead">
              Plain-language explanations for each field on government forms, common mistakes to avoid, and official
              blank forms where available.
            </p>
          </div>
          {canManage && (
            <Link href="/form-guides/manage" className="btn btn-primary">
              Manage form guides
            </Link>
          )}
        </div>

        <form method="GET" action="/form-guides" className="panel mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_220px_auto] sm:items-end">
          <label className="field-label">
            Search guides
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by form name, service, or agency"
              className="field-input mt-1"
            />
          </label>
          <label className="field-label">
            Category
            <select name="category" defaultValue={category} className="field-input mt-1">
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary">
              Search
            </button>
            {(q || category) && (
              <Link href="/form-guides" className="btn btn-secondary">
                Clear
              </Link>
            )}
          </div>
        </form>

        {guides.length === 0 ? (
          <div className="panel mt-8 p-6">
            <h2 className="text-lg font-semibold text-heading">No form guides match this view</h2>
            <p className="mt-2 text-sm text-secondary">
              {q || category
                ? "Try clearing your search or choosing another category."
                : "Published form guides will appear here once an admin publishes them."}
            </p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {guides.map((guide) => (
              <li key={guide.id}>
                <Link
                  href={`/form-guides/${guide.slug}`}
                  className="panel flex h-full flex-col p-5 transition-colors duration-150 hover:border-selected hover:bg-selected-surface"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {guide.service && (
                      <span className="rounded-full border border-line-choice bg-accent-surface px-2.5 py-0.5 capitalize text-label">
                        {guide.service.category}
                      </span>
                    )}
                    {!guide.service && guide.customService && (
                      <span className="rounded-full border border-line-choice bg-accent-surface px-2.5 py-0.5 text-label">
                        {guide.customService}
                      </span>
                    )}
                    {guide.blankFormUrl && (
                      <span className="rounded-full border border-line-choice bg-notice px-2.5 py-0.5 text-strong">
                        Official blank form
                      </span>
                    )}
                    {guide.service?.archived && (
                      <span className="rounded-full border border-line-choice bg-frame px-2.5 py-0.5 text-secondary">
                        Withdrawn service
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 text-lg font-semibold text-heading">{guide.title}</h2>
                  <p className="mt-1.5 text-sm text-notice-ink">{guide.summary}</p>
                  <div className="mt-auto pt-4 text-xs text-secondary">
                    <p>{guide.sourceAgency || guide.service?.agency || "Source agency not recorded"}</p>
                    <p className="mt-1">
                      {guide.sampleFields.length}{" "}
                      {guide.sampleFields.length === 1 ? "annotated field" : "annotated fields"}
                      {guide.lastReviewedAt ? ` · Reviewed ${formatDate(guide.lastReviewedAt)}` : ""}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
