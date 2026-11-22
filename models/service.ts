// MODEL: services, their document requirements, and citizens' saved checklists.
import { prisma } from "@/lib/db";
import type { Answers, Condition, Question } from "./checklist";

export const listServices = () =>
  prisma.service.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: { slug: true, name: true, category: true, summary: true },
  });

export async function findServiceBySlug(slug: string) {
  const service = await prisma.service.findUnique({
    where: { slug },
    include: { requirements: { orderBy: { sortOrder: "asc" } } },
  });
  if (!service) return null;
  // The JSON columns are written only by the seed script and (later) admins; their shape is
  // documented in prisma/schema.prisma.
  return {
    ...service,
    questions: service.questions as Question[],
    requirements: service.requirements.map((r) => ({ ...r, when: r.when as Condition })),
  };
}

export type ServiceWithRules = NonNullable<Awaited<ReturnType<typeof findServiceBySlug>>>;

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
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true, service: { select: { slug: true, name: true } } },
  });

// Admin overview only: how many citizens kept a checklist for this service. A count, never who.
export const countSavedChecklists = (serviceId: string) => prisma.savedChecklist.count({ where: { serviceId } });
