import Link from "next/link";
import { AppHeader } from "./app-header";

type TemplateRow = { key: string; subject: string; version: number; updatedAt: Date };

export function NotificationAdminView({
  name,
  templates,
}: {
  name: string;
  templates: TemplateRow[];
}) {
  return (
    <div className="page-shell">
      <AppHeader name={name} role="ADMIN" current="/notifications/admin" />
      <main className="page-main space-y-6">
        <header>
          <span className="page-eyebrow">Admin</span>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="page-lead">Edit email templates. Delivery status is tracked in Resend.</p>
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
      </main>
    </div>
  );
}
