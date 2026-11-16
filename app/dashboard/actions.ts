"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/(auth)/actions";
import { prisma } from "@/lib/db";
import { getSessionProfile, requireProfile } from "@/lib/profile";
import { isActiveAdmin } from "@/lib/roles";
import { validateProfile } from "@/lib/validation";

// Account setup for a signed-in user with no profile yet (first Google sign-in).
export async function completeAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getSessionProfile();
  const parsed = validateProfile(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };
  const { phone, role, department } = parsed.data;

  // upsert with an empty update: an account that already has a profile can never use this
  // to change its own role.
  await prisma.profile.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      name: user.name,
      email: user.email,
      phone,
      role,
      department,
      status: role === "GOV_EMPLOYEE" ? "PENDING" : "ACTIVE",
    },
  });
  redirect("/dashboard");
}

// Admin only: approve or reject a pending government employee registration.
export async function reviewEmployee(formData: FormData) {
  const admin = await requireProfile();
  if (!isActiveAdmin(admin)) throw new Error("Only admins can review registrations.");

  const userId = String(formData.get("userId") ?? "");
  const status = formData.get("decision") === "approve" ? "ACTIVE" : "REJECTED";

  // updateMany so the role and status guards are part of the write itself.
  await prisma.profile.updateMany({
    where: { userId, role: "GOV_EMPLOYEE", status: "PENDING" },
    data: { status },
  });
  revalidatePath("/dashboard");
}
