"use server";
// CONTROLLER: builds and saves a document checklist. Every export is a public endpoint.

import { revalidatePath } from "next/cache";
import { applicableDocuments, checklistQuestions } from "@/models/application-form";
import { parseAnswers } from "@/models/checklist";
import { findForm } from "@/models/service-form";
import { canSaveProgress } from "@/models/roles";
import { deleteSavedChecklist, findServiceBySlug, saveAnswers } from "@/models/service";
import { toItems } from "./checklist";
import { requireProfile } from "./session";
import type { ChecklistState } from "./types";
import { listCitizenDocumentKeys } from "@/models/vault";

export async function checklistAction(_prev: ChecklistState, formData: FormData): Promise<ChecklistState> {
  const profile = await requireProfile();
  const slug = String(formData.get("service") ?? "");
  const [service, form] = await Promise.all([findServiceBySlug(slug), findForm(slug)]);
  if (!service || !form) return { error: "This service is no longer listed. Go back and pick another one." };

  if (formData.get("intent") === "delete") {
    if (!canSaveProgress(profile)) return { error: "Only citizen accounts can delete saved checklists." };
    await deleteSavedChecklist(profile.userId, service.id);
    revalidatePath("/dashboard");
    revalidatePath(`/checklist/${slug}`);
    return { deleted: true };
  }

  const parsed = parseAnswers(checklistQuestions(form), Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  const items = toItems(applicableDocuments(form, parsed.data));
  const validIds = new Set(items.map((item) => item.id));
  const manuallyChecked = formData.getAll("checked").filter((value): value is string => typeof value === "string");
  const uploaded = canSaveProgress(profile) ? await listCitizenDocumentKeys(profile.userId, slug) : [];
  const checkedKeys = [...new Set(
    [...manuallyChecked, ...uploaded].filter(key => validIds.has(key)),
  )];
  if (formData.get("intent") !== "save") return { items, checkedKeys };

  if (!canSaveProgress(profile)) return { items, checkedKeys, error: "Only citizen accounts can save checklists." };
  await saveAnswers(profile.userId, service.id, parsed.data, checkedKeys);
  revalidatePath("/dashboard");
  revalidatePath(`/checklist/${slug}`);
  return { items, checkedKeys, saved: true };
}

export async function deleteSavedChecklistAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  const slug = String(formData.get("service") ?? "");
  const service = await findServiceBySlug(slug);
  if (!service) return;
  await deleteSavedChecklist(profile.userId, service.id);
  revalidatePath("/dashboard");
  revalidatePath("/checklist", "layout");
  revalidatePath(`/checklist/${slug}`);
}
