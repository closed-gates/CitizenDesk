import Link from "next/link";
import { retryNotificationAction } from "@/controllers/notification-admin";
import { AppHeader } from "./app-header";

type TemplateRow = { key: string; subject: string; version: number; updatedAt: Date };
type OutboxRow = {
  id: string;
  notificationType: string;
  channel: string;
  status: string;
  dueAt: Date;
  attempts: number;
  lastError: string | null;
  userId: string;
};

export function NotificationAdminView({
  name,
  templates,
  outbox,
}: {
  name: string;
  templates: TemplateRow[];
  outbox: OutboxRow[];
}) {
  return (
    <div className="page-shell">
      <AppHeader name={name} role="ADMIN" current="/notifications/admin" />
      <main className="page-main space-y-6">
        <header>
          <span className="page-eyebrow">Admin</span>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="page-lead">Edit email templates and retry failed or stuck outbox rows.</p>
        </header>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Email templates</h2>
          <ul className="mt-3 divide-y divide-line-item">
            {templates.map((row) => (
              <li key={row.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-ink">{row.key}</p>
                  <p className="text-sm text-secondary">
                    v{row.version} · {row.subject}
                  </p>
                </div>
                <Link href={`/notifications/admin/templates/${row.key}`} className="btn btn-secondary btn-sm">
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Upcoming and failed</h2>
          {outbox.length === 0 ? (
            <p className="mt-3 text-sm text-secondary">Nothing waiting or failed.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line-item">
              {outbox.map((row) => (
                <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {row.notificationType} · {row.channel} · {row.status}
                    </p>
                    <p className="text-secondary">
                      Due {row.dueAt.toISOString()} · attempts {row.attempts}
                      {row.lastError ? ` · ${row.lastError}` : ""}
                    </p>
                  </div>
                  {(row.status === "FAILED" || row.status === "SKIPPED") && (
                    <form action={retryNotificationAction}>
                      <input type="hidden" name="id" value={row.id} />
                      <button type="submit" className="btn btn-primary btn-sm">
                        Retry
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
