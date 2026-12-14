"use server";

import { revalidatePath } from "next/cache";
import { notifyInAppOnly } from "@/models/notification-events";
import { changeQueue } from "@/models/office-queue";
import { canOpenOfficeQueue } from "@/models/roles";
import { requireProfile } from "./session";

export async function updateQueueAction(_previous: string, data: FormData) {
  const profile = await requireProfile();
  if (!canOpenOfficeQueue(profile)) return "Office queue is only available to office staff.";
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
    await notifyInAppOnly({
      userId: result.userId,
      notificationType: "APPLICATION_STATUS_UPDATE",
      sourceKind: "queue",
      sourceId: `${String(data.get("appointment") ?? "")}:${String(data.get("intent"))}:${Date.now()}`,
      payload: { title: "Office queue update", body: result.message },
    });
  }
  return "";
}
