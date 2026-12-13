"use server";

import { revalidatePath } from "next/cache";
import {
  deletePushSubscription,
  getNotificationPreference,
  listPushSubscriptions,
  savePushSubscription,
  upsertNotificationPreference,
} from "@/models/notification-preference";
import { canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadNotificationPreferencesPage() {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return { forbidden: true as const, name: profile.name };
  return {
    forbidden: false as const,
    name: profile.name,
    preference: await getNotificationPreference(profile.userId),
    subscriptions: await listPushSubscriptions(profile.userId),
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  };
}

export async function saveNotificationPreferenceAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  const existing = await getNotificationPreference(profile.userId);
  await upsertNotificationPreference(profile.userId, {
    // Citizen feature is in-app; keep stored push flag unchanged if the form omits it.
    pushEnabled: formData.has("pushEnabled") ? formData.get("pushEnabled") === "on" : existing.pushEnabled,
    timezone: String(formData.get("timezone") ?? "Asia/Dhaka"),
    sendHour: Number(formData.get("sendHour") ?? 9),
    quietStartMinute: null,
    quietEndMinute: null,
    emailExpiryFallback: formData.get("emailExpiryFallback") === "on",
  });
  revalidatePath("/account");
}

export async function savePushSubscriptionAction(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return { ok: false, error: "Only citizens can enable push." };
  if (!input.endpoint || !input.keys?.p256dh || !input.keys?.auth) {
    return { ok: false, error: "Invalid subscription." };
  }
  await savePushSubscription({
    userId: profile.userId,
    endpoint: input.endpoint,
    p256dh: input.keys.p256dh,
    auth: input.keys.auth,
    userAgent: null,
  });
  revalidatePath("/account");
  return { ok: true };
}

export async function removePushSubscriptionAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  await deletePushSubscription(profile.userId, String(formData.get("endpoint") ?? ""));
  revalidatePath("/account");
}
