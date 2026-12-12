import type { Metadata } from "next";
import { loadNotificationAdminPage } from "@/controllers/notification-admin";
import { NotificationAdminView } from "@/views/notification-admin-view";

export const metadata: Metadata = { title: "Notification admin" };
export const instant = false;

export default async function NotificationAdminPage() {
  const data = await loadNotificationAdminPage();
  return <NotificationAdminView name={data.name} templates={data.templates} outbox={data.outbox} />;
}
