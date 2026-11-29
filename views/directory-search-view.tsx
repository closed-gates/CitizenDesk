"use client";
// VIEW: search results / category browse page.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DirectorySearchData } from "@/controllers/directory";
import { AppHeader } from "./app-header";
import { VerificationBadge } from "./verification-badge";

export function DirectorySearchView({ viewer, query, category, results, total, categories }: DirectorySearchData) {
  const router = useRouter();
  const [q, setQ] = useState(query);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category) params.set("category", category);
    router.push(`/directory/search?${params}`);
  }

  function clearCategory() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    router.push(`/directory/search?${params}`);
  }

  function clearQuery() {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    router.push(`/directory/search?${params}`);
  }

  const hasFilters = !!query || !!category;
  const categoryLabel = categories.find((c) => c.slug === category)?.label;

  return (
    <div className="min-h-dvh">
      <AppHeader name={viewer.name} role={viewer.role} current="/directory" />
      <main className="mx-auto max-w-[1132px] px-4 pt-10 pb-16">
        <Link href="/directory" className="inline-flex items-center gap-1 text-sm text-secondary hover:text-ink">
          ← Back to directory
        </Link>

        {/* Search bar */}
        <form onSubmit={submit} role="search" className="mt-5 flex max-w-2xl gap-2">
          <label htmlFor="res-search" className="sr-only">
            Search services
          </label>
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-secondary" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.75" />
                <path d="M13 13l3.5 3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
            </span>
            <input
              id="res-search"
              type="search"
              placeholder="Search services…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="field-input mt-0 pl-10"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>

        {/* Active filters */}
        {hasFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {query && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line-choice bg-accent-surface px-3 py-1 text-label">
                &ldquo;{query}&rdquo;
                <button type="button" onClick={clearQuery} aria-label={`Remove query "${query}"`} className="text-secondary hover:text-ink">
                  ×
                </button>
              </span>
            )}
            {category && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line-choice bg-accent-surface px-3 py-1 text-label capitalize">
                {categoryLabel ?? category}
                <button type="button" onClick={clearCategory} aria-label="Remove category filter" className="text-secondary hover:text-ink">
                  ×
                </button>
              </span>
            )}
          </div>
        )}

        {/* Category filter pills */}
        <nav aria-label="Filter by category" className="mt-4 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/directory/search?${new URLSearchParams({ ...(query ? { q: query } : {}), category: cat.slug })}`}
              className={`rounded-full border px-3 py-1 text-sm transition-colors duration-100 capitalize ${
                cat.slug === category
                  ? "border-selected bg-selected text-white"
                  : "border-line-choice bg-frame text-label hover:bg-hover"
              }`}
            >
              {cat.label}
            </Link>
          ))}
        </nav>

        {/* Result count */}
        {hasFilters && (
          <p className="mt-6 text-sm text-secondary">
            {total === 0
              ? "No services found"
              : `${total} service${total === 1 ? "" : "s"} found${query ? ` for "${query}"` : ""}${
                  category ? ` in ${categoryLabel ?? category}` : ""
                }`}
          </p>
        )}

        {/* Empty state */}
        {hasFilters && results.length === 0 && (
          <div className="panel mt-4 p-6">
            <p className="text-base font-semibold text-heading">No matching services</p>
            <p className="mt-1 text-sm text-secondary">
              Try a shorter keyword, check the spelling, or browse a category below.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Link key={cat.slug} href={`/directory/search?category=${cat.slug}`} className="btn btn-secondary btn-sm capitalize">
                  {cat.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {!hasFilters && <p className="mt-6 text-secondary">Enter a search term or choose a category to get started.</p>}

        {results.length > 0 && (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {results.map((s) => (
              <li key={s.slug}>
                <Link
                  href={`/directory/${s.slug}`}
                  className="panel flex h-full flex-col gap-1 p-5 transition-colors duration-150 hover:border-selected hover:bg-selected-surface"
                >
                  <span className="text-xs capitalize text-secondary">{s.category}</span>
                  <span className="mt-0.5 text-base font-semibold text-heading">{s.name}</span>
                  <span className="mt-1 text-sm text-notice-ink">{s.summary}</span>
                  <span className="mt-1.5 text-xs text-secondary">{s.agency}</span>
                  <span className="mt-3">
                    <VerificationBadge verifiedAt={s.verifiedAt} />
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
