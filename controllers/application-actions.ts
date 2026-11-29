"use server";
// CONTROLLER: an employee approving or rejecting an application. A public endpoint: it re-checks
// the employee's role and department itself.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findApplicationById, recordReview } from "@/models/application";
import { todayInDhaka, validateReview } from "@/models/application-workflow";
import { canReviewApplications } from "@/models/roles";
import { requireProfile } from "./session";
import type { DraftState } from "./types";

export async function reviewApplicationAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canReviewApplications(profile)) return { error: "Only approved government employees can review applications." };

  const id = String(formData.get("application") ?? "");
  const application = await findApplicationById(id);
  if (!application || application.department !== profile.department)
    return { error: "This application is not one your department reviews." };

  const review = validateReview(Object.fromEntries(formData), todayInDhaka());
  if (!review.ok) return { error: review.error };

  if (!(await recordReview(id, profile.userId, profile.department!, review.data)))
    return { error: "This application was already reviewed or is assigned to a colleague. Reload the page." };
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  redirect("/applications");
}
