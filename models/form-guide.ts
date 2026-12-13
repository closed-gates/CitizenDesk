// MODEL: database queries and mutations for Form Guides.
// Only this file queries the FormGuide table.
import { prisma } from "@/lib/db";
import {
  parseSampleFields,
  type ContentStatus,
  type FormGuideField,
  type FormGuideInput,
} from "./form-guide-rules";

export type FormGuideServiceLink = {
  slug: string;
  name: string;
  category: string;
  agency: string;
  sourceUrl: string;
  archived: boolean;
  hasForm: boolean;
};

export type FormGuideRecord = {
  id: string;
  slug: string;
  serviceSlug: string | null;
  customService: string;
  service: FormGuideServiceLink | null;
  title: string;
  summary: string;
  status: ContentStatus;
  blankFormUrl: string | null;
  blankFormLabel: string;
  blankFormNote: string;
  sourceAgency: string;
  sourceUrl: string | null;
  formVersion: string;
  lastReviewedAt: Date | null;
  sampleFields: FormGuideField[];
  generalTips: string;
  createdAt: Date;
  updatedAt: Date;
};

const guideInclude = {
  service: {
    select: {
      slug: true,
      name: true,
      category: true,
      agency: true,
      sourceUrl: true,
      archived: true,
      form: { select: { slug: true } },
    },
  },
} as const;

type GuideRow = {
  id: string;
  slug: string;
  serviceSlug: string | null;
  customService: string;
  title: string;
  summary: string;
  status: ContentStatus;
  blankFormUrl: string | null;
  blankFormLabel: string;
  blankFormNote: string;
  sourceAgency: string;
  sourceUrl: string | null;
  formVersion: string;
  lastReviewedAt: Date | null;
  sampleFields: unknown;
  generalTips: string;
  createdAt: Date;
  updatedAt: Date;
  service: {
    slug: string;
    name: string;
    category: string;
    agency: string;
    sourceUrl: string;
    archived: boolean;
    form: { slug: string } | null;
  } | null;
};

function toRecord(row: GuideRow): FormGuideRecord {
  return {
    id: row.id,
    slug: row.slug,
    serviceSlug: row.serviceSlug,
    customService: row.customService,
    service: row.service
      ? {
          slug: row.service.slug,
          name: row.service.name,
          category: row.service.category,
          agency: row.service.agency,
          sourceUrl: row.service.sourceUrl,
          archived: row.service.archived,
          hasForm: row.service.form !== null,
        }
      : null,
    title: row.title,
    summary: row.summary,
    status: row.status,
    blankFormUrl: row.blankFormUrl,
    blankFormLabel: row.blankFormLabel,
    blankFormNote: row.blankFormNote,
    sourceAgency: row.sourceAgency,
    sourceUrl: row.sourceUrl,
    formVersion: row.formVersion,
    lastReviewedAt: row.lastReviewedAt,
    sampleFields: parseSampleFields(row.sampleFields),
    generalTips: row.generalTips,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listPublishedFormGuides(filters?: { q?: string; category?: string }): Promise<FormGuideRecord[]> {
  const q = filters?.q?.trim();
  const category = filters?.category?.trim();

  const rows = await prisma.formGuide.findMany({
    where: {
      status: "PUBLISHED",
      ...(category ? { service: { is: { category } } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { summary: { contains: q, mode: "insensitive" } },
              { sourceAgency: { contains: q, mode: "insensitive" } },
              { service: { is: { name: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    include: guideInclude,
    orderBy: [{ title: "asc" }],
  });

  return rows.map(toRecord);
}

export async function getPublishedFormGuideBySlug(slug: string): Promise<FormGuideRecord | null> {
  const row = await prisma.formGuide.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: guideInclude,
  });
  return row ? toRecord(row) : null;
}

export async function getPublishedFormGuideForService(
  serviceSlug: string,
): Promise<{ slug: string; title: string } | null> {
  return prisma.formGuide.findFirst({
    where: { serviceSlug, status: "PUBLISHED" },
    select: { slug: true, title: true },
  });
}

export async function listAllFormGuidesAdmin(): Promise<FormGuideRecord[]> {
  const rows = await prisma.formGuide.findMany({
    include: guideInclude,
    orderBy: [{ updatedAt: "desc" }, { title: "asc" }],
  });
  return rows.map(toRecord);
}

export async function getFormGuideByIdAdmin(id: string): Promise<FormGuideRecord | null> {
  const row = await prisma.formGuide.findUnique({
    where: { id },
    include: guideInclude,
  });
  return row ? toRecord(row) : null;
}

export async function listServicesForContentSelect() {
  return prisma.service.findMany({
    orderBy: [{ archived: "asc" }, { name: "asc" }],
    select: { slug: true, name: true, category: true, agency: true, archived: true },
  });
}

export async function saveFormGuide(
  input: FormGuideInput,
  id?: string,
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
  const existingSlug = await prisma.formGuide.findFirst({
    where: { slug: input.slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (existingSlug) {
    return { ok: false, error: `A form guide with slug "${input.slug}" already exists.` };
  }

  if (input.serviceSlug) {
    const serviceExists = await prisma.service.findUnique({
      where: { slug: input.serviceSlug },
      select: { slug: true },
    });
    if (!serviceExists) {
      return { ok: false, error: "The selected government service does not exist." };
    }
    const existingServiceGuide = await prisma.formGuide.findFirst({
      where: { serviceSlug: input.serviceSlug, ...(id ? { id: { not: id } } : {}) },
      select: { id: true },
    });
    if (existingServiceGuide) {
      return { ok: false, error: "That service already has a Form Guide. Edit the existing guide instead." };
    }
  }

  const data = {
    slug: input.slug,
    serviceSlug: input.serviceSlug,
    customService: input.customService,
    title: input.title,
    summary: input.summary,
    status: input.status,
    blankFormUrl: input.blankFormUrl,
    blankFormLabel: input.blankFormLabel,
    blankFormNote: input.blankFormNote,
    sourceAgency: input.sourceAgency,
    sourceUrl: input.sourceUrl,
    formVersion: input.formVersion,
    lastReviewedAt: input.lastReviewedAt ? new Date(`${input.lastReviewedAt}T00:00:00Z`) : null,
    sampleFields: input.sampleFields,
    generalTips: input.generalTips,
  };

  if (id) {
    const updated = await prisma.formGuide.update({
      where: { id },
      data,
      select: { id: true, slug: true },
    });
    return { ok: true, ...updated };
  }

  const created = await prisma.formGuide.create({
    data,
    select: { id: true, slug: true },
  });
  return { ok: true, ...created };
}

export async function setFormGuideStatus(id: string, status: ContentStatus): Promise<boolean> {
  const result = await prisma.formGuide.updateMany({
    where: { id },
    data: { status },
  });
  return result.count === 1;
}

export async function deleteFormGuide(id: string): Promise<boolean> {
  const result = await prisma.formGuide.deleteMany({
    where: { id },
  });
  return result.count === 1;
}
