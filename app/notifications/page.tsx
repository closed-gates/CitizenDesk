import type { Metadata } from "next";
import { loadNotificationsInboxPage } from "@/controllers/in-app-notifications";
import { NotificationsInboxView } from "@/views/notifications-inbox-view";

export const metadata: Metadata = { title: "Notifications" };
export const instant = false;

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const page = Number(params.page ?? "1");
  const data = await loadNotificationsInboxPage(page);
  return (
    <NotificationsInboxView
      name={data.name}
      role={data.role}
      items={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      unreadCount={data.unreadCount}
      notice={params.notice}
    />
  );
}