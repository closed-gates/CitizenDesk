"use server";
// CONTROLLER: log in, sign up, log out. Every export here is a Server Action, which makes it a
// public endpoint: validate input and never export helpers from this file.

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { hasDepartment } from "@/models/department-record";
import { createProfile } from "@/models/profile";
import { safeRedirectPath } from "@/models/in-app-notification-rules";
import { validateSignup } from "@/models/validation";
import type { FormState } from "./types";

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const { error } = await auth.signIn.email({ email, password });
  if (error?.code === "email_not_confirmed") return { verifyEmail: email };
  if (error) return { error: error.message || "We could not log you in. Try again." };

  redirect(safeRedirectPath(String(formData.get("callbackURL") ?? "")));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = validateSignup(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };
  if (parsed.data.department && !(await hasDepartment(parsed.data.department))) return { error: "Choose an available department." };
  const { name, email, password, ...profile } = parsed.data;

  const { data, error } = await auth.signUp.email({ name, email, password });
  if (error || !data?.user) return { error: error?.message || "We could not create your account. Try again." };

  // shortcut: if this insert fails the auth user already exists with no profile, and the
  // dashboard asks them for their account type again on first load. Nothing is lost.
  // The role comes from the validated form (never ADMIN).
  await createProfile({ userId: data.user.id, name, email, ...profile });

  // No session token means the branch requires email verification before the first log-in.
  if (!data.token) return { verifyEmail: email };

  redirect("/dashboard");
}

export async function logOut() {
  const { data: session } = await auth.getSession();
  const userId = session?.user?.id;
  if (userId) {
    const { deleteAllPushSubscriptions } = await import("@/models/notification-preference");
    await deleteAllPushSubscriptions(userId);
  }
  await auth.signOut();
  redirect("/login");
}
