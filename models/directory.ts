import { prisma } from "@/lib/db";
import { scoreServiceMatch } from "./directory-search";

export const CATEGORIES = [
  "identity",
  "transport",
  "tax",
  "land",
  "business",
  "health",
  "education",
  "utilities",
  "legal",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_DESCRIPTIONS: Record<Category, string> = {
  identity: "Passports, national ID cards and birth certificates",
  transport: "Driving licences, vehicle registration and road permits",
  tax: "Income tax, VAT registration and tax certificates",
  land: "Land registration, mutation and plot information",
  business: "Trade licences, company registration and import permits",
  health: "Medical certificates, drug licences and health facility approvals",
  education: "Student registration, certificates and scholarship applications",
  utilities: "Electricity, gas, water and utility connections",
  legal: "Court certificates, police clearance and legal attestations",
};

export type DirectoryServiceSummary = {
  slug: string;
  name: string;
  category: string;
  summary: string;
  agency: string;
  verifiedAt: Date | null;
};

export type DirectoryServiceDetail = DirectoryServiceSummary & {
  sourceUrl: string;
  sourceLinks: { id: string; url: string; label: string; domain: string }[];
};

const published = { archived: false, form: { isNot: null } };
const summary = { slug: true, name: true, category: true, summary: true, agency: true, verifiedAt: true };

export async function countByCategory(): Promise<Record<string, number>> {
  const groups = await prisma.service.groupBy({ by: ["category"], where: published, _count: true });
  return Object.fromEntries(groups.map(group => [group.category, group._count]));
}

export async function searchServices(tokens: string[], category?: string): Promise<DirectoryServiceSummary[]> {
  const items = await prisma.service.findMany({ where: { ...published, category }, select: summary, orderBy: { name: "asc" } });
  if (!tokens.length) return items;
  return items.map(row => ({ row, score: scoreServiceMatch(row, tokens) }))
    .filter(item => item.score > 0).sort((a, b) => b.score - a.score).map(item => item.row);
}

export async function getServiceDetail(slug: string): Promise<DirectoryServiceDetail | null> {
  const row = await prisma.service.findUnique({ where: { slug, ...published } });
  if (!row) return null;
  const links = row.sourceLinks as { label: string; url: string }[];
  return { ...row, sourceLinks: links.map((link, i) => ({
    ...link, id: slug + "-" + i, domain: new URL(link.url).hostname.replace(/^www\./, ""),
  })) };
}

export function getRelatedServices(slug: string, category: string) {
  return prisma.service.findMany({ where: { ...published, category, slug: { not: slug } }, select: summary, orderBy: { name: "asc" }, take: 4 });
}

export async function suggestServices(tokens: string[], limit = 12) {
  if (!tokens.length) return [];
  return (await searchServices(tokens)).slice(0, limit).map(({ slug, name, category }) => ({ slug, name, category }));
}
