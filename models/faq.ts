// MODEL: database queries and mutations for FAQ and Help Center entries.
// Only this file queries the FaqEntry table.
import { prisma } from "@/lib/db";
import type { ContentStatus } from "./form-guide-rules";
import type { FaqInput, FaqTopicValue } from "./faq-rules";

export type FaqServiceLink = {
  slug: string;
  name: string;
  archived: boolean;
};

export type FaqRecord = {
  id: string;
  slug: string;
  question: string;
  answer: string;
  topic: FaqTopicValue;
  customTopic: string;
  serviceSlug: string | null;
  customService: string;
  service: FaqServiceLink | null;
  status: ContentStatus;
  citizendeskPath: string | null;
  citizendeskLabel: string;
  sourceAgency: string;
  sourceUrl: string | null;
  lastReviewedAt: Date | null;
  dependsOnCircumstances: boolean;
  circumstanceNote: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

const faqInclude = {
  service: {
    select: {
      slug: true,
      name: true,
      archived: true,
    },
  },
} as const;

type FaqRow = {
  id: string;
  slug: string;
  question: string;
  answer: string;
  topic: FaqTopicValue;
  customTopic: string;
  serviceSlug: string | null;
  customService: string;
  status: ContentStatus;
  citizendeskPath: string | null;
  citizendeskLabel: string;
  sourceAgency: string;
  sourceUrl: string | null;
  lastReviewedAt: Date | null;
  dependsOnCircumstances: boolean;
  circumstanceNote: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  service: {
    slug: string;
    name: string;
    archived: boolean;
  } | null;
};

function toRecord(row: FaqRow): FaqRecord {
  return {
    id: row.id,
    slug: row.slug,
    question: row.question,
    answer: row.answer,
    topic: row.topic,
    customTopic: row.customTopic,
    serviceSlug: row.serviceSlug,
    customService: row.customService,
    service: row.service,
    status: row.status,
    citizendeskPath: row.citizendeskPath,
    citizendeskLabel: row.citizendeskLabel,
    sourceAgency: row.sourceAgency,
    sourceUrl: row.sourceUrl,
    lastReviewedAt: row.lastReviewedAt,
    dependsOnCircumstances: row.dependsOnCircumstances,
    circumstanceNote: row.circumstanceNote,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listPublishedFaqs(filters?: {
  q?: string;
  topic?: string;
  serviceSlug?: string;
}): Promise<FaqRecord[]> {
  const q = filters?.q?.trim();
  const topic = filters?.topic?.trim();
  const serviceSlug = filters?.serviceSlug?.trim();

  const rows = await prisma.faqEntry.findMany({
    where: {
      status: "PUBLISHED",
      ...(topic ? { topic: topic as FaqTopicValue } : {}),
      ...(serviceSlug ? { serviceSlug } : {}),
      ...(q
        ? {
            OR: [
              { question: { contains: q, mode: "insensitive" } },
              { answer: { contains: q, mode: "insensitive" } },
              { customTopic: { contains: q, mode: "insensitive" } },
              { customService: { contains: q, mode: "insensitive" } },
              { sourceAgency: { contains: q, mode: "insensitive" } },
              { service: { is: { name: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    include: faqInclude,
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });

  return rows.map(toRecord);
}

export async function listAllFaqsAdmin(): Promise<FaqRecord[]> {
  const rows = await prisma.faqEntry.findMany({
    include: faqInclude,
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });
  return rows.map(toRecord);
}

export async function getFaqByIdAdmin(id: string): Promise<FaqRecord | null> {
  const row = await prisma.faqEntry.findUnique({
    where: { id },
    include: faqInclude,
  });
  return row ? toRecord(row) : null;
}

export async function saveFaqEntry(
  input: FaqInput,
  id?: string,
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
  const existingSlug = await prisma.faqEntry.findFirst({
    where: { slug: input.slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (existingSlug) {
    return { ok: false, error: `An FAQ entry with slug "${input.slug}" already exists.` };
  }

  if (input.serviceSlug) {
    const serviceExists = await prisma.service.findUnique({
      where: { slug: input.serviceSlug },
      select: { slug: true },
    });
    if (!serviceExists) {
      return { ok: false, error: "The selected government service does not exist." };
    }
  }

  const data = {
    slug: input.slug,
    question: input.question,
    answer: input.answer,
    topic: input.topic,
    customTopic: input.customTopic,
    serviceSlug: input.serviceSlug,
    customService: input.customService,
    status: input.status,
    citizendeskPath: input.citizendeskPath,
    citizendeskLabel: input.citizendeskLabel,
    sourceAgency: input.sourceAgency,
    sourceUrl: input.sourceUrl,
    lastReviewedAt: input.lastReviewedAt ? new Date(`${input.lastReviewedAt}T00:00:00Z`) : null,
    dependsOnCircumstances: input.dependsOnCircumstances,
    circumstanceNote: input.circumstanceNote,
    sortOrder: input.sortOrder,
  };

  if (id) {
    const updated = await prisma.faqEntry.update({
      where: { id },
      data,
      select: { id: true, slug: true },
    });
    return { ok: true, ...updated };
  }

  const created = await prisma.faqEntry.create({
    data,
    select: { id: true, slug: true },
  });
  return { ok: true, ...created };
}

export async function setFaqStatus(id: string, status: ContentStatus): Promise<boolean> {
  const result = await prisma.faqEntry.updateMany({
    where: { id },
    data: { status },
  });
  return result.count === 1;
}

export async function deleteFaqEntry(id: string): Promise<boolean> {
  const result = await prisma.faqEntry.deleteMany({
    where: { id },
  });
  return result.count === 1;
}

export async function moveFaqOrder(id: string, direction: "up" | "down"): Promise<boolean> {
  const rows = await prisma.faqEntry.findMany({
    select: { id: true, sortOrder: true },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });

  const index = rows.findIndex((row) => row.id === id);
  if (index === -1) return false;

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= rows.length) return false;

  const reordered = [...rows];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(targetIndex, 0, moved);

  const updates = reordered
    .map((row, idx) => ({ id: row.id, nextOrder: idx, prevOrder: row.sortOrder }))
    .filter((item) => item.nextOrder !== item.prevOrder);

  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((item) =>
        prisma.faqEntry.update({
          where: { id: item.id },
          data: { sortOrder: item.nextOrder },
        }),
      ),
    );
  }

  return true;
}
