// VIEW: the employee's review queue, or the admin's view of all applications.
import Link from "next/link";
import type { ApplicationListData } from "@/controllers/applications";
import { AppHeader } from "./app-header";
import { StatusBadge } from "./status-badge";

const formatDate = (date: Date | null) =>
  date ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date) : "—";

const rowClass =
  "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line-item py-3 last:border-0";
const linkClass = "font-medium text-primary underline underline-offset-4";

export function ApplicationListView({ viewer, mode, queue, reviewed, all }: ApplicationListData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/applications" />
      <main className="page-main">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Applications</h1>
        {mode === "employee" ? (
          <>
            <p className="mt-2 text-lg text-muted">
              {queue.length === 0
                ? `Nothing is waiting for review in the ${viewer.department}.`
                : `${queue.length} ${queue.length === 1 ? "application is" : "applications are"} waiting for your review, oldest first.`}
            </p>
            <div className="mt-8 grid items-start gap-4 lg:grid-cols-12">
              <section className="panel p-5 lg:col-span-7">
                <h2 className="text-sm font-semibold">Waiting for review</h2>
                {queue.length === 0 ? (
                  <p className="mt-3 text-sm text-secondary">Submitted applications for your department appear here.</p>
                ) : (
                  <ul className="mt-2">
                    {queue.map((a) => (
                      <li key={a.id} className={rowClass}>
                        <div className="min-w-0">
                          <Link href={`/applications/${a.id}`} className={linkClass}>
                            <span data-person-name>{a.citizen}</span>
                          </Link>
                          <p className="text-sm text-secondary">
                            {a.form} · submitted {formatDate(a.submittedAt)}
                          </p>
                        </div>
                        <Link href={`/applications/${a.id}`} className="btn btn-primary btn-sm">
                          Review
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="panel p-5 lg:col-span-5">
                <h2 className="text-sm font-semibold">Reviewed by you</h2>
                {reviewed.length === 0 ? (
                  <p className="mt-3 text-sm text-secondary">Your last 10 decisions appear here.</p>
                ) : (
                  <ul className="mt-2">
                    {reviewed.map((a) => (
                      <li key={a.id} className={rowClass}>
                        <div className="min-w-0">
                          <Link href={`/applications/${a.id}`} className={linkClass}>
                            <span data-person-name>{a.citizen}</span>
                          </Link>
                          <p className="text-sm text-secondary">
                            {a.form} · {formatDate(a.reviewedAt)}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-lg text-muted">Every submitted application, newest first. Employees review them.</p>
            <section className="panel mt-8 overflow-x-auto p-5">
              {all.length === 0 ? (
                <p className="text-sm text-secondary">No applications have been submitted yet.</p>
              ) : (
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="text-secondary">
                      <th scope="col" className="pb-2 font-normal">
                        Citizen
                      </th>
                      <th scope="col" className="pb-2 font-normal">
                        Form
                      </th>
                      <th scope="col" className="pb-2 font-normal">
                        Assigned to
                      </th>
                      <th scope="col" className="pb-2 font-normal">
                        Submitted
                      </th>
                      <th scope="col" className="pb-2 font-normal">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {all.map((a) => (
                      <tr key={a.id} className="border-t border-line-item">
                        <td className="py-2.5 pr-3">
                          <Link href={`/applications/${a.id}`} className={linkClass}>
                            <span data-person-name>{a.citizen}</span>
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 text-item">{a.form}</td>
                        <td className="py-2.5 pr-3 text-item">{a.assignee ?? "No one yet"}</td>
                        <td className="py-2.5 pr-3 text-item tabular-nums">{formatDate(a.submittedAt)}</td>
                        <td className="py-2.5">
                          <StatusBadge status={a.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
