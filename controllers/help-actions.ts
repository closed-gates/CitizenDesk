"use server";
// CONTROLLER: admin server actions for FAQ and Help Center entries.
// Every action re-checks the session and active admin role on the server.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteFaqEntry, moveFaqOrder, saveFaqEntry, setFaqStatus } from "@/models/faq";
import { validateFaqInput } from "@/models/faq-rules";
import { canManageHelpContent } from "@/models/roles";
import { requireProfile } from "./session";
import type { DraftState } from "./types";

export async function saveFaqAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) {
    return { error: "Only active admins can create or edit Help Center entries." };
  }

  const id = String(formData.get("id") ?? "").trim() || undefined;
  const parsed = validateFaqInput({
    slug: String(formData.get("slug") ?? ""),
    question: String(formData.get("question") ?? ""),
    answer: String(formData.get("answer") ?? ""),
    topic: String(formData.get("topic") ?? "USING_CITIZENDESK"),
    customTopic: String(formData.get("customTopic") ?? ""),
    serviceSlug: String(formData.get("serviceSlug") ?? ""),
    customService: String(formData.get("customService") ?? ""),
    status: String(formData.get("status") ?? "DRAFT"),
    citizendeskPath: String(formData.get("citizendeskPath") ?? ""),
    citizendeskLabel: String(formData.get("citizendeskLabel") ?? ""),
    sourceAgency: String(formData.get("sourceAgency") ?? ""),
    sourceUrl: String(formData.get("sourceUrl") ?? ""),
    lastReviewedAt: String(formData.get("lastReviewedAt") ?? ""),
    dependsOnCircumstances: formData.get("dependsOnCircumstances") === "on",
    circumstanceNote: String(formData.get("circumstanceNote") ?? ""),
    sortOrder: String(formData.get("sortOrder") ?? "0"),
  });

  if (!parsed.ok) return { error: parsed.error };

  const saved = await saveFaqEntry(parsed.data, id);
  if (!saved.ok) return { error: saved.error };

  revalidatePath("/help");
  revalidatePath("/help/manage");
  redirect(`/help/manage?saved=${encodeURIComponent(saved.slug)}`);
}

export async function toggleFaqStatusAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) return;

  const id = String(formData.get("id") ?? "").trim();
  const nextStatus = formData.get("status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  if (!id) return;

  await setFaqStatus(id, nextStatus);
  revalidatePath("/help");
  revalidatePath("/help/manage");
}

export async function deleteFaqAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) return;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  await deleteFaqEntry(id);
  revalidatePath("/help");
  revalidatePath("/help/manage");
}

export async function moveFaqAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) return;

  const id = String(formData.get("id") ?? "").trim();
  const direction = formData.get("direction") === "up" ? "up" : formData.get("direction") === "down" ? "down" : null;
  if (!id || !direction) return;

  await moveFaqOrder(id, direction);
  revalidatePath("/help");
  revalidatePath("/help/manage");
}
