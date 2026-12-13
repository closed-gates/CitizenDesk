import Link from "next/link";
import type { Profile } from "@/models/profile";
import type { InboxItem } from "@/models/in-app-notification";
import { AppHeader } from "./app-header";
import { MarkAllNotificationsRead } from "./mark-all-notifications-read";
import { NotificationInboxLink } from "./notification-inbox-link";

function formatWhen(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export function NotificationsInboxView({
  name,
  role,
  items,
  total,
  page,
  pageSize,
  totalPages,
  unreadCount,
  notice,
}: {
  name: string;
  role: Profile["role"];
  items: InboxItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  unreadCount: number;
  notice?: string;
}) {
  return (
    <div className="page-shell">
      <AppHeader name={name} role={role} current="/notifications" />
      <main className="page-main space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="page-eyebrow">Inbox</span>
            <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
            <p className="page-lead">Every update about your services in one place.</p>
          </div>
          {items.length > 0 && <MarkAllNotificationsRead unreadCount={unreadCount} />}
        </header>
        {notice && (
          <p role="status" className="rounded-xl bg-muted-surface px-4 py-3 text-sm text-secondary">
            {notice}
          </p>
        )}
        {items.length === 0 ? (
          <section className="panel p-6 text-sm text-secondary">Nothing here yet. We will list updates when something changes.</section>
        ) : (
          <ul className="panel divide-y divide-line-item">
            {items.map((row) => (
              <li key={row.id}>
                <NotificationInboxLink
                  id={row.id}
                  className={`block w-full border-l-2 px-5 py-4 text-left hover:bg-hover ${
                    row.read ? "border-l-transparent bg-frame" : "border-l-primary bg-hover"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className={`font-semibold ${row.read ? "text-secondary" : "text-heading"}`}>{row.title}</p>
                    {!row.read && (
                      <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold leading-none text-frame">
                        New
                      </span>
                    )}
                  </div>
                  <p className={`mt-1 text-sm ${row.read ? "text-muted" : "text-secondary"}`}>{row.body}</p>
                  <p className="mt-2 text-xs text-muted">{formatWhen(row.createdAt)}</p>
                </NotificationInboxLink>
              </li>
            ))}
          </ul>
        )}
        {totalPages > 1 && (
          <nav className="flex flex-wrap items-center gap-3 text-sm" aria-label="Notification pages">
            {page > 1 && (
              <Link href={`/notifications?page=${page - 1}`} className="btn btn-secondary btn-sm">
                Newer
              </Link>
            )}
            <span className="text-secondary">
              Page {page} of {totalPages}
            </span>
            {page < totalPages && (
              <Link href={`/notifications?page=${page + 1}`} className="btn btn-secondary btn-sm">
                Older
              </Link>
            )}
          </nav>
        )}
      </main>
    </div>
  );
}