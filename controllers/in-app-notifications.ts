"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loginWithReturn, pushOpenPath } from "@/models/in-app-notification-rules";
import {
  countUnreadInApp,
  inboxSnapshot,
  listInAppPage,
  markAllInAppRead,
  markAllInAppUnread,
  markInAppRead,
  openInAppNotification,
} from "@/models/in-app-notification";
import { getOptionalSessionProfile, requireProfile } from "./session";

export async function loadNotificationsInboxPage(page: number) {
  const profile = await requireProfile();
  const [data, unreadCount] = await Promise.all([
    listInAppPage(profile.userId, page),
    countUnreadInApp(profile.userId),
  ]);
  return { name: profile.name, role: profile.role, unreadCount, ...data };
}

export async function pollInAppInboxAction() {
  const profile = await requireProfile();
  const snapshot = await inboxSnapshot(profile.userId);
  return {
    unread: snapshot.unreadCount,
    items: snapshot.items.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      href: row.href,
      read: row.read,
      at: row.createdAt.toISOString(),
    })),
  };
}

export async function markInAppReadServerAction(id: string) {
  const profile = await requireProfile();
  await markInAppRead(profile.userId, id);
  return pollInAppInboxAction();
}

export async function markAllInAppReadServerAction() {
  const profile = await requireProfile();
  await markAllInAppRead(profile.userId);
  revalidatePath("/notifications");
  return pollInAppInboxAction();
}

export async function markAllInAppUnreadServerAction() {
  const profile = await requireProfile();
  await markAllInAppUnread(profile.userId);
  revalidatePath("/notifications");
  return pollInAppInboxAction();
}

/** Resolve ownership-checked target for client navigation (bell dropdown). */
export async function resolveInAppNotificationAction(
  id: string,
): Promise<{ ok: true; href: string } | { ok: false; error: string }> {
  const profile = await requireProfile();
  const result = await openInAppNotification(profile.userId, id);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/notifications");
  return { ok: true, href: result.href };
}

export async function handleInAppNotificationGo(id: string) {
  const session = await getOptionalSessionProfile();
  const returnPath = pushOpenPath(id);
  if (!session?.user) redirect(loginWithReturn(returnPath));
  if (!session.profile) redirect("/dashboard");

  const result = await openInAppNotification(session.profile.userId, id);
  if (!result.ok) {
    redirect(`/notifications?notice=${encodeURIComponent(result.error)}`);
  }
  revalidatePath("/notifications");
  redirect(result.href);
}

export async function markNotificationReadAction(id: string) {
  return markInAppReadServerAction(id);
}

export async function markAllNotificationsReadAction() {
  return markAllInAppReadServerAction();
}