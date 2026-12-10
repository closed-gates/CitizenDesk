// CONTROLLER helper: who is making this request?
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { findProfile } from "@/models/profile";

// The signed-in user and their profile. Roles are read from the database on every request,
// never from the client. `profile` is null for an account that has not chosen an account type
// yet (a first Google sign-in); the dashboard then shows the account-setup step.
export async function getSessionProfile() {
  await connection(); // per-request only: stops the build from trying to prerender session reads
  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user) redirect("/login");

  return { user, profile: await findProfile(user.id) };
}

// For public pages that show signed-in navigation when a session exists.
export async function getOptionalSessionProfile() {
  await connection();
  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user) return null;

  return { user, profile: await findProfile(user.id) };
}

// For controllers that need a finished account.
export async function requireProfile() {
  const { profile } = await getSessionProfile();
  if (!profile) redirect("/dashboard"); // where the setup step lives
  return profile;
}
