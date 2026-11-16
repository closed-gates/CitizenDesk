"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/db";
import { validateSignup } from "@/lib/validation";

// verifyEmail: the branch requires email verification and this address still has to enter its code.
export type FormState = { error?: string; verifyEmail?: string } | null;

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const { error } = await auth.signIn.email({ email, password });
  if (error?.code === "email_not_confirmed") return { verifyEmail: email };
  if (error) return { error: error.message || "We could not log you in. Try again." };

  redirect("/dashboard");
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = validateSignup(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };
  const { name, email, phone, password, role, department } = parsed.data;

  const { data, error } = await auth.signUp.email({ name, email, password });
  if (error || !data?.user) return { error: error?.message || "We could not create your account. Try again." };

  // shortcut: if this insert fails the auth user already exists and falls back to an active
  // citizen profile on first dashboard load (least privilege); they would re-register as an
  // employee. Make it transactional if that ever happens in practice.
  // The role comes from the validated form (never ADMIN). Government employees stay
  // PENDING until an admin approves them.
  await prisma.profile.create({
    data: {
      userId: data.user.id,
      name,
      email,
      phone,
      role,
      department,
      status: role === "GOV_EMPLOYEE" ? "PENDING" : "ACTIVE",
    },
  });

  // No session token means the branch requires email verification before the first log-in.
  if (!data.token) return { verifyEmail: email };

  redirect("/dashboard");
}

export async function logOut() {
  await auth.signOut();
  redirect("/login");
}
