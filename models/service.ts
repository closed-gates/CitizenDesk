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

function parseCheckedKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((v): v is string => typeof v === "string"))];
}

export async function getSavedChecklist(userId: string, serviceId: string) {
  const saved = await prisma.savedChecklist.findUnique({ where: { userId_serviceId: { userId, serviceId } } });
  if (!saved) return null;
  return {
    answers: saved.answers as Answers,
    checkedKeys: parseCheckedKeys(saved.checkedKeys),
  };
}

export async function getSavedAnswers(userId: string, serviceId: string) {
  return (await getSavedChecklist(userId, serviceId))?.answers ?? null;
}

export const saveAnswers = (userId: string, serviceId: string, answers: Answers, checkedKeys: string[] = []) =>
  prisma.savedChecklist.upsert({
    where: { userId_serviceId: { userId, serviceId } },
    update: { answers, checkedKeys },
    create: { userId, serviceId, answers, checkedKeys },
  });

export async function setSavedChecklistDocumentChecked(userId: string, serviceSlug: string, documentKey: string, checked: boolean) {
  const saved = await prisma.savedChecklist.findFirst({
    where: { userId, service: { slug: serviceSlug } },
    select: { serviceId: true, checkedKeys: true },
  });
  if (!saved) return;
  const keys = new Set(parseCheckedKeys(saved.checkedKeys));
  if (checked) keys.add(documentKey);
  else keys.delete(documentKey);
  await prisma.savedChecklist.update({
    where: { userId_serviceId: { userId, serviceId: saved.serviceId } },
    data: { checkedKeys: [...keys] },
  });
}

export const deleteSavedChecklist = (userId: string, serviceId: string) =>
  prisma.savedChecklist.deleteMany({ where: { userId, serviceId } });

export const listSavedChecklists = (userId: string) =>
  prisma.savedChecklist.findMany({
    where: { userId, service: { archived: false } },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true, service: { select: { slug: true, name: true } } },
  });

// Admin overview only: how many citizens kept a checklist for this service. A count, never who.
export const countSavedChecklists = (serviceId: string) => prisma.savedChecklist.count({ where: { serviceId } });
