"use server";
// CONTROLLER: builds and saves a document checklist. Every export is a public endpoint.

import { revalidatePath } from "next/cache";
import { buildChecklist, parseAnswers } from "@/models/checklist";
import { canSaveProgress } from "@/models/roles";
import { findServiceBySlug, saveAnswers } from "@/models/service";
import { requireProfile } from "./session";
import type { ChecklistState } from "./types";

export async function checklistAction(_prev: ChecklistState, formData: FormData): Promise<ChecklistState> {
  const profile = await requireProfile();
  const service = await findServiceBySlug(String(formData.get("service") ?? ""));
  if (!service) return { error: "This service is no longer listed. Go back and pick another one." };

  const parsed = parseAnswers(service.questions, Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  const items = buildChecklist(service.requirements, parsed.data).map(({ id, name, detail }) => ({ id, name, detail }));
  if (formData.get("intent") !== "save") return { items };

  if (!canSaveProgress(profile)) return { items, error: "Only citizen accounts can save checklists." };
  await saveAnswers(profile.userId, service.id, parsed.data);
  revalidatePath("/dashboard");
  return { items, saved: true };
}
