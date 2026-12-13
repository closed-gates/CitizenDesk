"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { resolveInAppNotificationAction } from "@/controllers/in-app-notifications";

/** Opens the owned target page for one inbox row (marks it read). */
export function NotificationInboxLink({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() => {
        start(async () => {
          const result = await resolveInAppNotificationAction(id);
          if (result.ok) router.push(result.href);
          else router.push(`/notifications?notice=${encodeURIComponent(result.error)}`);
        });
      }}
    >
      {children}
    </button>
  );
}
