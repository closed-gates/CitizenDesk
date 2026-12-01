// MODEL: services and citizens' saved checklists. A service's questions and documents are on
// its database-backed application form.
import { prisma } from "@/lib/db";
import type { Answers } from "./checklist";

export const listServices = () =>
  prisma.service.findMany({
    where: { archived: false, form: { isNot: null } },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: { slug: true, name: true, category: true, summary: true },
  });

export const findServiceBySlug = (slug: string) => prisma.service.findUnique({ where: { slug, archived: false, form: { isNot: null } } });

export async function getSavedAnswers(userId: string, serviceId: string) {
  const saved = await prisma.savedChecklist.findUnique({ where: { userId_serviceId: { userId, serviceId } } });
  return (saved?.answers as Answers | undefined) ?? null;
}

export const saveAnswers = (userId: string, serviceId: string, answers: Answers) =>
  prisma.savedChecklist.upsert({
    where: { userId_serviceId: { userId, serviceId } },
    update: { answers },
    create: { userId, serviceId, answers },
  });

export const listSavedChecklists = (userId: string) =>
  prisma.savedChecklist.findMany({
    where: { userId, service: { archived: false } },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true, service: { select: { slug: true, name: true } } },
  });

// Admin overview only: how many citizens kept a checklist for this service. A count, never who.
export const countSavedChecklists = (serviceId: string) => prisma.savedChecklist.count({ where: { serviceId } });
