// MODEL: the Profile table. Every query against it lives here; nothing outside models/
// imports the Prisma client.
import { prisma } from "@/lib/db";
import type { Profile } from "@/lib/generated/prisma/client";
import type { ProfileInput } from "./validation";

export type { Profile };

export const findProfile = (userId: string) => prisma.profile.findUnique({ where: { userId } });

export async function findProfileEmail(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { email: true } });
  return profile?.email ?? "";
}

// Creates the profile for a new account. Government employees start PENDING until an admin
// approves them. If the account already has a profile nothing changes, so this can never be
// used to switch an existing account's role.
export function createProfile(account: { userId: string; name: string; email: string } & ProfileInput) {
  return prisma.profile.upsert({
    where: { userId: account.userId },
    update: {},
    create: { ...account, status: account.role === "GOV_EMPLOYEE" ? "PENDING" : "ACTIVE" },
  });
}

// Approve or reject a registration. updateMany so the "pending government employee" guard is
// part of the write itself: any other account is left untouched.
export function reviewPendingEmployee(userId: string, decision: "ACTIVE" | "REJECTED") {
  return prisma.profile.updateMany({
    where: { userId, role: "GOV_EMPLOYEE", status: "PENDING" },
    data: { status: decision },
  });
}

export function updateAccountDetails(userId: string, data: { name: string; phone: string }) {
  return prisma.profile.update({ where: { userId }, data });
}

export function syncAccountEmail(userId: string, email: string) {
  return prisma.profile.update({ where: { userId }, data: { email } });
}

// Everything the admin dashboard shows.
export async function getAdminOverview() {
  const [byRole, pending, recent, employees] = await Promise.all([
    prisma.profile.groupBy({ by: ["role"], _count: true }),
    prisma.profile.findMany({ where: { role: "GOV_EMPLOYEE", status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    prisma.profile.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.profile.findMany({ where: { role: "GOV_EMPLOYEE" }, orderBy: [{ department: "asc" }, { name: "asc" }] }),
  ]);
  const count = (role: Profile["role"]) => byRole.find((row) => row.role === role)?._count ?? 0;
  return {
    counts: { citizens: count("CITIZEN"), employees: count("GOV_EMPLOYEE"), admins: count("ADMIN") },
    pending,
    recent,
    employees,
  };
}

export type AdminOverview = Awaited<ReturnType<typeof getAdminOverview>>;
