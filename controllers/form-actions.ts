"use server";
// CONTROLLER: a citizen saving, submitting and following up an application. Every export is a
// public endpoint: each one re-checks who is asking.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bookVisit, saveMyValues, submitApplication } from "@/models/application";
import { cleanDraft } from "@/models/application-form";
import { todayInDhaka, validateVisitDate } from "@/models/application-workflow";
import { findForm } from "@/models/form-definitions";
import { canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";
import type { DraftState } from "./types";

export async function saveDraftAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return { error: "Only citizen accounts can fill in application forms." };

  const form = findForm(String(formData.get("form") ?? ""));
  if (!form) return { error: "This form is no longer available." };

  const { values, missing, invalid } = cleanDraft(form, Object.fromEntries(formData));
  if (invalid.length) return { error: `Check the format of: ${invalid.join(", ")}.` };

  if (!(await saveMyValues(profile.userId, form.slug, values)))
    return { error: "This application has been submitted and can no longer be changed." };
  const savedAt = new Date().toISOString();
  if (formData.get("intent") !== "submit") return { missing, savedAt };

  if (missing.length) return { missing, savedAt, error: "Fill in every required field before you submit." };
  if (!(await submitApplication(profile.userId, form.slug, form.department)))
    return { error: "This application has already been submitted." };
  revalidatePath("/dashboard");
  redirect(`/forms/${form.slug}`);
}

export async function bookVisitAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  const day = validateVisitDate(String(formData.get("visitDate") ?? ""), todayInDhaka());
  if (!day.ok) return { error: day.error };

  if (!(await bookVisit(String(formData.get("application") ?? ""), profile.userId, day.data)))
    return { error: "This application is not waiting for a visit date." };
  revalidatePath(`/forms/${String(formData.get("form") ?? "")}`);
  revalidatePath("/dashboard");
  return { savedAt: new Date().toISOString() };
}
