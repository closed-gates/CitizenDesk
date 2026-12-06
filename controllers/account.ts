"use server";
// CONTROLLER: account setup and admin review. Every export here is a Server Action, which makes
// it a public endpoint: re-check the session and role in each one.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { addDepartment, changeEmployeeDepartment, deleteDepartment, hasDepartment } from "@/models/department-record";
import { createProfile, reviewPendingEmployee, syncAccountEmail, updateAccountDetails } from "@/models/profile";
import { isActiveAdmin } from "@/models/roles";
import { validateProfile } from "@/models/validation";
import { getSessionProfile, requireProfile } from "./session";
import type { FormState } from "./types";

// Account setup for a signed-in user with no profile yet (first Google sign-in).
export async function completeAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getSessionProfile();
  const parsed = validateProfile(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };
  if (parsed.data.department && !(await hasDepartment(parsed.data.department))) return { error: "Choose an available department." };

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

export async function updateAccount(formData: FormData) {
  const { user, profile } = await getSessionProfile();
  if (!profile) throw new Error("Finish setting up your account first.");
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  if (name.length < 2 || name.length > 100) return { error: "Enter a name between 2 and 100 characters." };
  if (phone && !/^\+?[\d\s()-]{7,20}$/.test(phone)) return { error: "Enter a valid phone number." };
  const { error } = await auth.updateUser({ name });
  if (error) return { error: error.message || "Could not update your name." };
  await updateAccountDetails(user.id, { name, phone });
  revalidatePath("/account");
  revalidatePath("/dashboard");
  return { success: "Account details saved." };
}

export async function changeEmployeeDepartmentAction(formData: FormData) {
  const admin = await requireProfile();
  if (!isActiveAdmin(admin)) throw new Error("Only admins can change employee departments.");
  const userId = String(formData.get("userId") ?? "");
  const department = String(formData.get("department") ?? "");
  if (!userId || !(await hasDepartment(department))) return;
  const updated = await changeEmployeeDepartment(userId, department);
  if (updated.count) revalidatePath("/dashboard");
}

export async function createDepartmentAction(formData: FormData): Promise<void> {
  const admin = await requireProfile();
  if (!isActiveAdmin(admin)) throw new Error("Only admins can create departments.");
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 120 || await hasDepartment(name)) return;
  try { await addDepartment(name); }
  catch (error) { if ((error as { code?: string }).code !== "P2002") throw error; }
  revalidatePath("/dashboard"); revalidatePath("/signup"); revalidatePath("/forms/manage");
}

export async function deleteDepartmentAction(formData: FormData): Promise<void> {
  const admin = await requireProfile();
  if (!isActiveAdmin(admin)) throw new Error("Only admins can delete departments.");
  const name = String(formData.get("name") ?? "");
  if (!name) return;
  const deleted = await deleteDepartment(name);
  revalidatePath("/dashboard");
  if (deleted) {
    for (const path of ["/dashboard", "/signup", "/forms/manage", "/walkthrough/manage", "/offices/manage"])
      revalidatePath(path);
  }
}

export async function changeAccountPassword(formData: FormData) {
  await requireProfile();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  if (newPassword.length < 8) return { error: "Use a password of at least 8 characters." };
  const { error } = await auth.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
  return error ? { error: error.message || "Could not change your password." } : { success: "Password changed. Other sessions were signed out." };
}

// Call after Neon Auth has verified the new address. The address always comes from the
// authenticated session, never from browser input.
export async function syncVerifiedAccountEmail() {
  const { user, profile } = await getSessionProfile();
  if (!profile) throw new Error("Finish setting up your account first.");
  await syncAccountEmail(user.id, user.email);
  revalidatePath("/account");
  return { success: "Email address updated." };
}

