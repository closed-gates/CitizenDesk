import { prisma } from "@/lib/db";
import { prerequisiteQuestionnaire, type PrerequisiteQuestion } from "./prerequisite-rules";

const published = { archived: false, form: { isNot: null } };
const scoped = (scope: string | null) => scope === null ? published
  : { archived: false, form: { is: { department: scope } } };

export async function listPrerequisiteTargets() {
  return prisma.service.findMany({
    where: { ...published, prerequisitePlan: { isNot: null } },
    orderBy: { name: "asc" },
    select: { slug: true, name: true },
  });
}

export async function loadPublishedPrerequisitePlan(slug: string) {
  const record = await prisma.prerequisitePlan.findFirst({
    where: { slug, service: published }, select: { questions: true },
  });
  const parsed = prerequisiteQuestionnaire.safeParse(record?.questions);
  if (!parsed.success) return null;
  const services = await prisma.service.findMany({
    where: { ...published, slug: { in: [slug, ...parsed.data.map(question => question.serviceSlug)] } },
    select: { slug: true, name: true, agency: true, form: { select: { department: true } } },
  });
  const target = services.find(service => service.slug === slug);
  // An archived or deleted prerequisite invalidates the plan until staff fix it.
  if (!target || services.length !== parsed.data.length + 1) return null;
  return { target, services, questions: parsed.data };
}

export async function loadPrerequisiteManagement(scope: string | null, slug?: string) {
  const [targets, services, plan] = await Promise.all([
    prisma.service.findMany({
      where: scoped(scope), orderBy: { name: "asc" },
      select: { slug: true, name: true, prerequisitePlan: { select: { slug: true } } },
    }),
    prisma.service.findMany({
      where: published, orderBy: { name: "asc" },
      select: { slug: true, name: true, agency: true },
    }),
    slug ? prisma.prerequisitePlan.findFirst({
      where: { slug, service: scoped(scope) }, select: { questions: true },
    }) : null,
  ]);
  const parsed = prerequisiteQuestionnaire.safeParse(plan?.questions);
  return { targets, services, questions: parsed.success ? parsed.data : null };
}

export async function savePrerequisitePlan(slug: string, questions: PrerequisiteQuestion[], scope: string | null) {
  return prisma.$transaction(async tx => {
    const prerequisiteSlugs = questions.map(question => question.serviceSlug);
    if (prerequisiteSlugs.includes(slug)) return false;
    if (await tx.service.count({ where: { ...published, slug: { in: prerequisiteSlugs } } }) !== prerequisiteSlugs.length) {
      return false;
    }
    await tx.service.update({
      where: { slug, ...scoped(scope) },
      data: { prerequisitePlan: { upsert: { create: { questions }, update: { questions } } } },
    });
    return true;
  });
}

export const deletePrerequisitePlan = (slug: string, scope: string | null) =>
  prisma.prerequisitePlan.deleteMany({ where: { slug, service: scoped(scope) } });
