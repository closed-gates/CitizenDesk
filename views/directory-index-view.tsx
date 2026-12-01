"use client";
// VIEW: directory landing page — search bar + category cards.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { DirectoryIndexData } from "@/controllers/directory";
import { AppHeader } from "./app-header";

export function DirectoryIndexView({ viewer, categories }: DirectoryIndexData) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<{ slug: string; name: string; category: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(-1);

  function fetchSuggestions(q: string) {
    if (debounce.current) clearTimeout(debounce.current);
    if (!q.trim()) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    debounce.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await window.fetch(`/directory/api/suggest?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = (await res.json()) as { suggestions: { slug: string; name: string; category: string }[] };
          setSuggestions(data.suggestions);
          setOpen(data.suggestions.length > 0);
        }
      } finally {
        setLoading(false);
      }
    }, 180);
  }

  function submit(q: string) {
    setOpen(false);
    if (q.trim()) router.push(`/directory/search?q=${encodeURIComponent(q.trim())}`);
  }

  function handleKey(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocused((f) => Math.min(f + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocused((f) => Math.max(f - 1, -1));
    } else if (e.key === "Enter" && focused >= 0) {
      e.preventDefault();
      const s = suggestions[focused];
      if (s) router.push(`/directory/${s.slug}`);
    } else if (e.key === "Escape") {
      setOpen(false);
      setFocused(-1);
    }
  }

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/directory" />
      <main className="page-main">
        <section className="directory-hero px-6 py-10 md:px-12 md:py-14">
          <span className="page-eyebrow">Verified government guides</span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">Government service directory</h1>
          <p className="page-lead">Search or browse all government services available to you as a citizen.</p>

          {/* Search bar */}
          <div className="relative mt-8 max-w-2xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit(query);
              }}
              role="search"
            >
              <label htmlFor="dir-search" className="sr-only">
                Search services
              </label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-4 text-secondary" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.75" />
                    <path d="M13 13l3.5 3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  ref={inputRef}
                  id="dir-search"
                  type="search"
                  role="combobox"
                  autoComplete="off"
                  placeholder='Search: "renew passport", "ড্রাইভিং লাইসেন্স"…'
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    fetchSuggestions(e.target.value);
                    setFocused(-1);
                  }}
                  onKeyDown={handleKey}
                  onFocus={() => {
                    if (suggestions.length > 0) setOpen(true);
                  }}
                  onBlur={() => setTimeout(() => setOpen(false), 150)}
                  aria-autocomplete="list"
                  aria-controls="dir-suggestions"
                  aria-expanded={open}
                  className="field-input mt-0 h-14 rounded-2xl border-line-input bg-white pl-11 pr-28 text-base shadow-card"
                />
                <button type="submit" className="btn btn-primary btn-sm absolute right-2" aria-label="Search">
                  Search
                </button>
              </div>
            </form>

            {/* Autocomplete dropdown */}
            {open && (
              <ul
                id="dir-suggestions"
                role="listbox"
                aria-label="Suggested services"
                className="panel absolute right-0 left-0 z-20 mt-1 max-h-80 overflow-y-auto py-1"
              >
                {suggestions.map((s, i) => (
                  <li key={s.slug} role="option" aria-selected={focused === i}>
                    <Link
                      href={`/directory/${s.slug}`}
                      className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-100 ${
                        focused === i ? "bg-accent-surface" : "hover:bg-hover"
                      }`}
                    >
                      <span className="font-medium text-heading">{s.name}</span>
                      <span className="ml-auto shrink-0 text-secondary capitalize">{s.category}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {loading && (
              <p className="mt-1.5 text-xs text-secondary" aria-live="polite">
                Searching…
              </p>
            )}
          </div>
        </section>

        {/* Category grid */}
        <section className="mt-12">
          <span className="page-eyebrow">Browse services</span>
          <h2 className="text-xl font-semibold text-heading">Browse by category</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <li key={cat.slug}>
                <Link
                  href={`/directory/search?category=${cat.slug}`}
                  className="panel flex h-full flex-col p-5 transition-colors duration-150 hover:border-selected hover:bg-selected-surface focus-visible:border-selected"
                >
                  <span className="text-base font-semibold text-heading">{cat.label}</span>
                  <span className="mt-1.5 text-sm text-secondary">{cat.description}</span>
                  <span className="mt-4 text-xs text-muted">
                    {cat.count === 0 ? "No services listed yet" : `${cat.count} service${cat.count === 1 ? "" : "s"}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
