"use client";

import Link from "next/link";
import { useState } from "react";

type AppRow = {
  id: string;
  formSlug: string;
  title: string;
  meta: string;
  progress: number;
  nextStep: string;
  tone: "ok" | "action" | "waiting";
  statusLabel: string;
  active: boolean;
};

export function DashboardAppsFilter({ applications }: { applications: AppRow[] }) {
  const [mode, setMode] = useState<"active" | "all">("active");
  const rows = mode === "active" ? applications.filter((row) => row.active) : applications;
  const emptyActive = mode === "active" && rows.length === 0 && applications.length > 0;

  return (
    <section className="panel overflow-hidden p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-item px-5 py-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-heading">Ongoing applications</h2>
          <p className="mt-1 text-sm text-secondary">Track progress and pick up where you left off.</p>
        </div>
        <div className="flex rounded-full bg-hover p-1 text-sm font-semibold" role="group" aria-label="Application filter">
          <button
            type="button"
            className={`rounded-full px-3 py-1.5 transition-colors duration-150 ${mode === "active" ? "bg-frame text-heading shadow-card" : "text-secondary"}`}
            aria-pressed={mode === "active"}
            onClick={() => setMode("active")}
          >
            Active
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1.5 transition-colors duration-150 ${mode === "all" ? "bg-frame text-heading shadow-card" : "text-secondary"}`}
            aria-pressed={mode === "all"}
            onClick={() => setMode("all")}
          >
            All
          </button>
        </div>
      </div>

      {applications.length === 0 ? (
        <p className="px-5 py-6 text-sm text-secondary">
          No applications yet.{" "}
          <Link href="/forms" className="font-semibold text-primary underline underline-offset-4">
            Fill in a form
          </Link>{" "}
          and its progress appears here.
        </p>
      ) : emptyActive ? (
        <p className="px-5 py-6 text-sm text-secondary">
          Nothing active right now. Switch to All to see finished applications.
        </p>
      ) : (
        <ul>
          {rows.map((row) => (
            <li key={row.id} className="border-b border-line-item last:border-0">
              <Link
                href={`/forms/${row.formSlug}`}
                className="flex items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-hover"
                aria-label={`Open ${row.title}`}
              >
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${
                    row.tone === "action" ? "bg-danger-surface text-danger" : "bg-shield text-verified"
                  }`}
                  aria-hidden="true"
                >
                  <DocIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-heading">{row.title}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.tone === "action"
                          ? "bg-danger-surface text-danger"
                          : row.tone === "waiting"
                            ? "bg-notice text-notice-ink"
                            : "bg-shield text-verified"
                      }`}
                    >
                      {row.statusLabel}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm text-secondary">{row.meta}</span>
                  <span className="mt-3 block h-2 overflow-hidden rounded-full bg-hover">
                    <span
                      className={`block h-full rounded-full ${row.tone === "action" ? "bg-danger" : "bg-primary"}`}
                      style={{ width: `${row.progress}%` }}
                    />
                  </span>
                  <span className="mt-1.5 flex justify-between gap-3 text-sm">
                    <span className="text-secondary">{row.nextStep}</span>
                    <span className="tabular-nums font-semibold text-heading">{row.progress}%</span>
                  </span>
                </span>
                <ChevronIcon />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {applications.length > 0 && (
        <div className="px-5 py-4 text-center">
          <Link href="/forms" className="text-sm font-semibold text-primary underline underline-offset-4">
            View all applications →
          </Link>
        </div>
      )}
    </section>
  );
}

function DocIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M6 3.5h5.5L14.5 7v9.5H6V3.5Z" strokeLinejoin="round" />
      <path d="M11.5 3.5V7h3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 10.5h4M8 13h4" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" className="shrink-0 text-fine" aria-hidden="true">
      <path d="m6.5 4.5 5 4.5-5 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
