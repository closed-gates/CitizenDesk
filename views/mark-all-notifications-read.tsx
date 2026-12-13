"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { markAllInAppReadServerAction } from "@/controllers/in-app-notifications";

export function MarkAllNotificationsRead({ unreadCount }: { unreadCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      disabled={pending || unreadCount === 0}
      onClick={() =>
        start(async () => {
          await markAllInAppReadServerAction();
          router.refresh();
        })
      }
    >
      {pending ? "Marking…" : "Mark all as read"}
    </button>
  );
}
