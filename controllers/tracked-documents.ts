"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { calendarDateInZone } from "@/models/notification-rules";
import {
  createTrackedDocument,
  listTrackableServicesForDocuments,
} from "@/models/tracked-document";
import { canSaveProgress } from "@/models/roles";
import { getSessionProfile, requireProfile } from "./session";

export async function loadTrackedDocumentsPage(notice?: string) {
  const { user, profile } = await getSessionProfile();
  const services = await listTrackableServicesForDocuments();
  const today = calendarDateInZone(new Date(), "Asia/Dhaka");
  if (!profile || !canSaveProgress(profile)) {
    return { forbidden: true as const, name: user.name, services, today, notice };
  }
  return {
    forbidden: false as const,
    name: user.name,
    services,
    today,
    notice,
  };
}

export async function createTrackedDocumentAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  const result = await createTrackedDocument({
    userId: profile.userId,
    serviceSlug: String(formData.get("service") ?? ""),
    otherServiceName: String(formData.get("otherServiceName") ?? ""),
    reference: String(formData.get("reference") ?? ""),
    issueOn: String(formData.get("issueOn") ?? ""),
    expiryOn: String(formData.get("expiryOn") ?? ""),
  });
  if (!result.ok) {
    redirect(`/documents?notice=${encodeURIComponent(result.error)}`);
  }
  revalidatePath("/documents");
  revalidatePath("/dashboard");
  redirect("/dashboard");
}