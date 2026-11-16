import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/db";

// The signed-in user and their profile. Roles are read from the database on every request,
// never from the client. `profile` is null for an account that has not chosen an account type
// yet (a first Google sign-in); the dashboard then shows the account-setup step.
export async function getSessionProfile() {
  await connection(); // per-request only: stops the build from trying to prerender session reads
  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user) redirect("/login");

  const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
  return { user, profile };
}

// For pages and actions that need a finished account.
export async function requireProfile() {
  const { profile } = await getSessionProfile();
  if (!profile) redirect("/dashboard"); // where the setup step lives
  return profile;
}
