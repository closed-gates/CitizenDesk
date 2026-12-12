"use server";
// CONTROLLER: an employee approving or rejecting an application. A public endpoint: it re-checks
// the employee's role and department itself.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmail } from "@/lib/email";
import { releaseDocumentVisit, scheduleDocumentVisit } from "@/models/appointment";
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
    return { error: "This application was already reviewed. Reload the page." };
  if (review.data.decision === "approve") await scheduleDocumentVisit(application.userId, id);
  if (review.data.decision === "reject") {
    const cancelled = await releaseDocumentVisit(id, profile.department!);
    if (cancelled) await sendEmail(cancelled.email, "Your office token was cancelled", "Your office visit is no longer required. Open your application to read the review.");
  }
  revalidatePath("/applications");
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  revalidatePath(`/forms/${application.formSlug}`);
  redirect("/applications");
}
