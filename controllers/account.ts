"use server";
// CONTROLLER: account setup and admin review. Every export here is a Server Action, which makes
// it a public endpoint: re-check the session and role in each one.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createProfile, reviewPendingEmployee } from "@/models/profile";
import { isActiveAdmin } from "@/models/roles";
import { validateProfile } from "@/models/validation";
import { getSessionProfile, requireProfile } from "./session";
import type { FormState } from "./types";

// Account setup for a signed-in user with no profile yet (first Google sign-in).
export async function completeAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getSessionProfile();
  const parsed = validateProfile(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  await createProfile({ userId: user.id, name: user.name, email: user.email, ...parsed.data });
  redirect("/dashboard");
}

// Admin only: approve or reject a pending government employee registration.
export async function reviewEmployee(formData: FormData) {
  const admin = await requireProfile();
  if (!isActiveAdmin(admin)) throw new Error("Only admins can review registrations.");

  const userId = String(formData.get("userId") ?? "");
  await reviewPendingEmployee(userId, formData.get("decision") === "approve" ? "ACTIVE" : "REJECTED");
  revalidatePath("/dashboard");
}
