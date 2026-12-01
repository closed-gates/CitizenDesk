"use server";
// CONTROLLER: builds and saves a document checklist. Every export is a public endpoint.

import { revalidatePath } from "next/cache";
import { applicableDocuments, checklistQuestions } from "@/models/application-form";
import { parseAnswers } from "@/models/checklist";
import { findForm } from "@/models/service-form";
import { canSaveProgress } from "@/models/roles";
import { findServiceBySlug, saveAnswers } from "@/models/service";
import { toItems } from "./checklist";
import { requireProfile } from "./session";
import type { ChecklistState } from "./types";

export async function checklistAction(_prev: ChecklistState, formData: FormData): Promise<ChecklistState> {
  const profile = await requireProfile();
  const slug = String(formData.get("service") ?? "");
  const [service, form] = await Promise.all([findServiceBySlug(slug), findForm(slug)]);
  if (!service || !form) return { error: "This service is no longer listed. Go back and pick another one." };

  const parsed = parseAnswers(checklistQuestions(form), Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  const items = toItems(applicableDocuments(form, parsed.data));
  if (formData.get("intent") !== "save") return { items };

  if (!canSaveProgress(profile)) return { items, error: "Only citizen accounts can save checklists." };
  await saveAnswers(profile.userId, service.id, parsed.data);
  revalidatePath("/dashboard");
  return { items, saved: true };
}
