import { handleInAppNotificationGo } from "@/controllers/in-app-notifications";

export const instant = false;

export default async function NotificationGoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await handleInAppNotificationGo(id);
}