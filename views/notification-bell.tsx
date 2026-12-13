"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import {
  markAllInAppUnreadServerAction,
  pollInAppInboxAction,
  resolveInAppNotificationAction,
} from "@/controllers/in-app-notifications";
import { bellKeyboardNext, formatUnreadBadge } from "@/models/in-app-notification-rules";

type InboxPollItem = {
  id: string;
  title: string;
  body: string;
  href: string;
  read: boolean;
  at: string;
};

const POLL_MS = 5_000;

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export function NotificationBell() {
  const panelId = useId();
  const router = useRouter();
  const [items, setItems] = useState<InboxPollItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(-1);
  const [pending, start] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);

  const apply = useCallback((data: { unread: number; items: InboxPollItem[] }) => {
    setItems(data.items);
    setUnread(data.unread);
  }, []);

  const refresh = useCallback(() => {
    start(async () => {
      try {
        apply(await pollInAppInboxAction());
      } catch {
        /* signed out or network blip */
      }
    });
  }, [apply, start]);

  useEffect(() => {
    refresh();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);

    function onFocus() {
      refresh();
    }
    function onVisibility() {
      if (document.visibilityState === "visible") refresh();
    }

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    refresh();
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open, refresh]);

  function onBellKeyDown(event: React.KeyboardEvent) {
    const next = bellKeyboardNext({ open, focusIndex, itemCount: items.length }, event.key);
    if ("close" in next && next.close) {
      event.preventDefault();
      setOpen(false);
      setFocusIndex(-1);
      return;
    }
    if (next.open !== open) {
      event.preventDefault();
      setOpen(next.open);
      setFocusIndex(next.focusIndex);
      return;
    }
    if (next.focusIndex !== focusIndex) {
      event.preventDefault();
      setFocusIndex(next.focusIndex);
    }
    if ("activateIndex" in next && next.activateIndex !== undefined) {
      event.preventDefault();
      const row = items[next.activateIndex];
      if (row) openRow(row.id);
    }
  }

  function openRow(id: string) {
    start(async () => {
      setOpen(false);
      try {
        const result = await resolveInAppNotificationAction(id);
        if (result.ok) {
          apply(await pollInAppInboxAction());
          router.push(result.href);
          return;
        }
        router.push(`/notifications?notice=${encodeURIComponent(result.error)}`);
      } catch {
        router.push(`/notifications/go/${id}`);
      }
    });
  }

  function markAllUnread() {
    start(async () => {
      try {
        apply(await markAllInAppUnreadServerAction());
      } catch {
        /* ignore */
      }
    });
  }

  const hasRead = items.some((row) => row.read);

  const badge = formatUnreadBadge(unread);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="btn btn-secondary btn-sm relative min-w-9 px-2"
        aria-label={badge ? `${unread} unread notifications` : "Notifications"}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onBellKeyDown}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-brand-ink">
          <path
            d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 1 0-14 0v5l-2 2v1h18v-1l-2-2Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
        {badge ? (
          <span
            className="absolute -right-1 -top-1 min-w-[1.15rem] rounded-full bg-danger px-1 py-0.5 text-center text-[10px] font-bold leading-none text-frame"
            aria-hidden="true"
          >
            {badge}
          </span>
        ) : null}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-[min(100vw-2rem,22rem)] rounded-xl border border-line bg-frame shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line-item px-4 py-3">
            <h2 className="text-sm font-bold text-heading">Notifications</h2>
            <button
              type="button"
              className="text-xs font-semibold text-primary underline underline-offset-4 disabled:opacity-50"
              onClick={markAllUnread}
              disabled={pending || !hasRead}
            >
              Mark all as unread
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto" role="list">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-secondary">
                No notifications yet. Updates about your applications and visits appear here.
              </p>
            ) : (
              items.map((row, index) => (
                <button
                  key={row.id}
                  type="button"
                  role="listitem"
                  aria-current={!row.read ? true : undefined}
                  tabIndex={focusIndex === index ? 0 : -1}
                  className={`block w-full border-b border-line-item px-4 py-3 text-left last:border-0 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus ${
                    row.read
                      ? "border-l-2 border-l-transparent bg-frame"
                      : "border-l-2 border-l-primary bg-hover"
                  }`}
                  onClick={() => openRow(row.id)}
                  onKeyDown={onBellKeyDown}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-semibold ${row.read ? "text-secondary" : "text-heading"}`}>
                      {row.title}
                    </p>
                    {!row.read && (
                      <span className="mt-0.5 shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-frame">
                        New
                      </span>
                    )}
                  </div>
                  <p className={`mt-0.5 line-clamp-2 text-xs ${row.read ? "text-muted" : "text-secondary"}`}>
                    {row.body}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">{formatWhen(row.at)}</p>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-line-item px-4 py-2">
            <Link
              href="/notifications"
              className="text-xs font-semibold text-primary underline underline-offset-4"
              onClick={() => setOpen(false)}
            >
              View all
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
