// MODEL: government service directory.
// Queries the existing NeonDB `Service` table directly via `pg` (no Prisma dependency or schema migration).
import { Pool } from "pg";
import { getAgencyForSlug, getSourceLinksForSlug, type SourceLinkItem } from "./directory-meta";
import { scoreServiceMatch } from "./directory-search";

const globalForPool = globalThis as unknown as { directoryPool?: Pool };

function getPool(): Pool {
  if (!globalForPool.directoryPool) {
    globalForPool.directoryPool = new Pool({
      connectionString: process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full"),
    });
  }
  return globalForPool.directoryPool;
}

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
  sourceLinks: SourceLinkItem[];
};

type ServiceRow = {
  slug: string;
  name: string;
  category: string;
  summary: string;
  sourceUrl: string;
  verifiedAt: Date | null;
};

function toSummary(row: ServiceRow): DirectoryServiceSummary {
  return {
    slug: row.slug,
    name: row.name,
    category: row.category,
    summary: row.summary,
    agency: getAgencyForSlug(row.slug),
    verifiedAt: row.verifiedAt,
  };
}

export async function countByCategory(): Promise<Record<string, number>> {
  const { rows } = await getPool().query<{ category: string; count: string }>(
    `SELECT category, COUNT(*)::text AS count FROM "Service" GROUP BY category`,
  );
  return Object.fromEntries(rows.map((r) => [r.category, Number(r.count)]));
}

export async function searchServices(
  tokens: string[],
  category?: string,
): Promise<DirectoryServiceSummary[]> {
  const { rows } = category
    ? await getPool().query<ServiceRow>(
      `SELECT slug, name, category, summary, "sourceUrl", "verifiedAt" FROM "Service" WHERE category = $1 ORDER BY name ASC`,
      [category],
    )
    : await getPool().query<ServiceRow>(
      `SELECT slug, name, category, summary, "sourceUrl", "verifiedAt" FROM "Service" ORDER BY name ASC`,
    );

  const items = rows.map(toSummary);
  if (tokens.length === 0) return items;

  return items
    .map((row) => ({ row, score: scoreServiceMatch(row, tokens) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.row);
}

export async function getServiceDetail(slug: string): Promise<DirectoryServiceDetail | null> {
  const { rows } = await getPool().query<ServiceRow>(
    `SELECT slug, name, category, summary, "sourceUrl", "verifiedAt" FROM "Service" WHERE slug = $1 LIMIT 1`,
    [slug],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    ...toSummary(row),
    sourceUrl: row.sourceUrl,
    sourceLinks: getSourceLinksForSlug(row.slug, row.sourceUrl),
  };
}

export async function getRelatedServices(slug: string, category: string): Promise<DirectoryServiceSummary[]> {
  const { rows } = await getPool().query<ServiceRow>(
    `SELECT slug, name, category, summary, "sourceUrl", "verifiedAt" FROM "Service" WHERE category = $1 AND slug <> $2 ORDER BY name ASC LIMIT 4`,
    [category, slug],
  );
  return rows.map(toSummary);
}

export async function suggestServices(
  tokens: string[],
  limit = 6,
): Promise<{ slug: string; name: string; category: string }[]> {
  if (tokens.length === 0) return [];
  const { rows } = await getPool().query<ServiceRow>(
    `SELECT slug, name, category, summary, "sourceUrl", "verifiedAt" FROM "Service" ORDER BY name ASC`,
  );
  return rows
    .map(toSummary)
    .map((row) => ({ row, score: scoreServiceMatch(row, tokens) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ row }) => ({ slug: row.slug, name: row.name, category: row.category }));
}
