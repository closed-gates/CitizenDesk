"use server";
// CONTROLLER: admin server actions for Form Guides.
// Every action re-checks the session and active admin role on the server.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteFormGuide, saveFormGuide, setFormGuideStatus } from "@/models/form-guide";
import { validateFormGuideInput } from "@/models/form-guide-rules";
import { canManageHelpContent } from "@/models/roles";
import { requireProfile } from "./session";
import type { DraftState } from "./types";

export async function saveFormGuideAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) {
    return { error: "Only active admins can create or edit form guides." };
  }

  const id = String(formData.get("id") ?? "").trim() || undefined;
  const parsed = validateFormGuideInput({
    slug: String(formData.get("slug") ?? ""),
    serviceSlug: String(formData.get("serviceSlug") ?? ""),
    customService: String(formData.get("customService") ?? ""),
    title: String(formData.get("title") ?? ""),
    summary: String(formData.get("summary") ?? ""),
    status: String(formData.get("status") ?? "DRAFT"),
    blankFormUrl: String(formData.get("blankFormUrl") ?? ""),
    blankFormLabel: String(formData.get("blankFormLabel") ?? ""),
    blankFormNote: String(formData.get("blankFormNote") ?? ""),
    sourceAgency: String(formData.get("sourceAgency") ?? ""),
    sourceUrl: String(formData.get("sourceUrl") ?? ""),
    formVersion: String(formData.get("formVersion") ?? ""),
    lastReviewedAt: String(formData.get("lastReviewedAt") ?? ""),
    sampleFields: String(formData.get("sampleFields") ?? "[]"),
    generalTips: String(formData.get("generalTips") ?? ""),
  });

  if (!parsed.ok) return { error: parsed.error };

  const saved = await saveFormGuide(parsed.data, id);
  if (!saved.ok) return { error: saved.error };

  revalidatePath("/form-guides");
  revalidatePath(`/form-guides/${saved.slug}`);
  revalidatePath("/form-guides/manage");
  revalidatePath("/directory");
  revalidatePath("/forms");
  redirect(`/form-guides/manage?saved=${encodeURIComponent(saved.slug)}`);
}

export async function toggleFormGuideStatusAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) return;

  const id = String(formData.get("id") ?? "").trim();
  const nextStatus = formData.get("status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  if (!id) return;

  await setFormGuideStatus(id, nextStatus);
  revalidatePath("/form-guides");
  revalidatePath("/form-guides/manage");
  revalidatePath("/directory");
  revalidatePath("/forms");
}

export async function deleteFormGuideAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) return;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  await deleteFormGuide(id);
  revalidatePath("/form-guides");
  revalidatePath("/form-guides/manage");
  revalidatePath("/directory");
  revalidatePath("/forms");
}
