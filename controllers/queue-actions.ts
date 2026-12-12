"use server";

import { revalidatePath } from "next/cache";
import { enqueueNotification } from "@/models/notification-outbox";
import { changeQueue } from "@/models/office-queue";
import { requireProfile } from "./session";

export async function updateQueueAction(_previous: string, data: FormData) {
  const profile = await requireProfile();
  const result = await changeQueue(profile, {
    intent: String(data.get("intent")),
    appointment: String(data.get("appointment") ?? ""),
    office: String(data.get("office") ?? ""),
    token: Number(data.get("token")),
    version: Number(data.get("version")),
    value: Number(data.get("value")),
  });
  if (result.error) return result.error;
  revalidatePath("/appointments", "layout");
  revalidatePath("/dashboard");
  if (result.userId && result.message) {
    await enqueueNotification({
      userId: result.userId,
      channel: "PUSH",
      notificationType: "APPLICATION_STATUS_UPDATE",
      sourceKind: "queue",
      sourceId: `${String(data.get("appointment") ?? "")}:${String(data.get("intent"))}:${Date.now()}`,
      dueAt: new Date(),
      payload: { title: "Office queue update", body: result.message },
    });
  }
  return "";
}
