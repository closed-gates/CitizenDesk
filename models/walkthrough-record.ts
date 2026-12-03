// MODEL: stored walkthrough guides. Only this file queries the Walkthrough table.
import { prisma } from "@/lib/db";
import type { WalkthroughDefinition, WalkthroughStep } from "./walkthrough-definitions";
import { feeChoicesForGuide, parseWalkthroughDraft, readFeeChoices } from "./walkthrough";

export type WalkthroughRecord = WalkthroughDefinition & {
  department: string;
  serviceName: string;
  category: string;
  summary: string;
  verifiedAt: Date | null;
};

function readRow(row: {
  slug: string;
  department: string;
  title: string;
  bnTitle: string;
  intro: string;
  bnIntro: string;
  sourceUrl: string;
  sourceLabel: string;
  estimatedRemaining: string;
  totalFeeLabel: string;
  summaryDocuments: unknown;
  feeChoices?: unknown;
  steps: unknown;
  service: { name: string; category: string; summary: string; verifiedAt: Date | null };
}): WalkthroughRecord | null {
  const parsed = parseWalkthroughDraft({
    slug: row.slug,
    title: row.title,
    bnTitle: row.bnTitle,
    intro: row.intro,
    bnIntro: row.bnIntro,
    sourceUrl: row.sourceUrl,
    sourceLabel: row.sourceLabel,
    estimatedRemaining: row.estimatedRemaining,
    totalFeeLabel: row.totalFeeLabel,
    summaryDocuments: row.summaryDocuments,
    feeChoices: row.feeChoices,
    steps: row.steps,
  });
  if (!parsed.ok) return null;
  return {
    ...parsed.data,
    department: row.department,
    serviceName: row.service.name,
    category: row.service.category,
    summary: row.service.summary,
    verifiedAt: row.service.verifiedAt,
  };
}

const includeService = {
  service: { select: { name: true, category: true, summary: true, verifiedAt: true } },
} as const;

export async function listWalkthroughRecords() {
  const rows = await prisma.walkthrough.findMany({
    where: { service: { archived: false } },
    orderBy: [{ service: { category: "asc" } }, { service: { name: "asc" } }],
    include: includeService,
  });
  return rows.flatMap((row) => {
    const guide = readRow(row);
    return guide ? [guide] : [];
  });
}

export async function getWalkthroughRecord(slug: string) {
  const row = await prisma.walkthrough.findFirst({
    where: { slug, service: { archived: false } },
    include: includeService,
  });
  return row ? readRow(row) : null;
}

export async function walkthroughExists(slug: string) {
  const row = await prisma.walkthrough.findFirst({
    where: { slug, service: { archived: false } },
    select: { slug: true },
  });
  return row !== null;
}

export async function getWalkthroughSteps(slugs: string[]) {
  if (slugs.length === 0) return new Map<string, WalkthroughStep[]>();
  const rows = await prisma.walkthrough.findMany({
    where: { slug: { in: slugs }, service: { archived: false } },
    select: { slug: true, steps: true },
  });
  const steps = new Map<string, WalkthroughStep[]>();
  for (const row of rows) {
    const parsed = parseWalkthroughDraft({
      slug: row.slug,
      title: "Guide",
      intro: "Guide",
      sourceLabel: "Source",
      sourceUrl: "https://example.gov.bd",
      estimatedRemaining: "1 day",
      totalFeeLabel: "Free",
      steps: row.steps,
    });
    if (parsed.ok) steps.set(row.slug, parsed.data.steps);
  }
  return steps;
}

// scope null: every department. A department string limits the list to that department.
export async function listManagedWalkthroughs(scope: string | null) {
  const rows = await prisma.walkthrough.findMany({
    where: { department: scope ?? undefined, service: { archived: false } },
    orderBy: { title: "asc" },
    select: { slug: true, title: true, department: true, steps: true, service: { select: { name: true } } },
  });
  return rows.map((row) => ({
    slug: row.slug,
    title: row.title,
    department: row.department,
    serviceName: row.service.name,
    stepCount: Array.isArray(row.steps) ? row.steps.length : 0,
  }));
}

export async function listServicesWithoutWalkthrough(scope: string | null) {
  return prisma.service.findMany({
    where: {
      archived: false,
      walkthrough: null,
      form: { is: { department: scope ?? undefined } },
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: { slug: true, name: true, category: true, form: { select: { department: true } } },
  });
}

export async function saveWalkthroughRecord(guide: WalkthroughDefinition, creating: boolean, scope: string | null) {
  const service = await prisma.service.findFirst({
    where: { slug: guide.slug, archived: false, form: { isNot: null } },
    select: { form: { select: { department: true } } },
  });
  const department = service?.form?.department;
  if (!department || (scope !== null && department !== scope)) return false;

  const data = {
    department,
    title: guide.title,
    bnTitle: guide.bnTitle,
    intro: guide.intro,
    bnIntro: guide.bnIntro,
    sourceUrl: guide.sourceUrl,
    sourceLabel: guide.sourceLabel,
    estimatedRemaining: guide.estimatedRemaining,
    totalFeeLabel: guide.totalFeeLabel,
    summaryDocuments: guide.summaryDocuments,
    feeChoices: guide.feeChoices,
    steps: guide.steps,
  };
  if (creating) {
    await prisma.walkthrough.create({ data: { slug: guide.slug, ...data } });
    return true;
  }
  const existing = await prisma.walkthrough.findUnique({
    where: { slug: guide.slug },
    select: { department: true },
  });
  if (!existing || (scope !== null && existing.department !== scope)) return false;
  await prisma.walkthrough.update({ where: { slug: guide.slug }, data });
  return true;
}

// Stored choices win. A driving licence guide with none yet keeps the published pair.
export async function feeChoicesFor(slug: string) {
  const row = await prisma.walkthrough.findUnique({
    where: { slug },
    select: { feeChoices: true },
  });
  return feeChoicesForGuide(slug, readFeeChoices(row?.feeChoices));
}

export async function deleteWalkthroughRecord(slug: string, scope: string | null) {
  const removed = await prisma.walkthrough.deleteMany({
    where: { slug, department: scope ?? undefined },
  });
  return removed.count === 1;
}
