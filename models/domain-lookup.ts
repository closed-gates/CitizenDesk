// MODEL: Scam Shield lookups against official lists. Never fetches user-supplied URLs.
import { prisma } from "@/lib/db";
import {
  evaluateLookup,
  LOOKUP_LIMIT,
  LOOKUP_WINDOW_MS,
  type LookupMatch,
} from "./scam-rules";

export async function runDomainLookup(userId: string, raw: string): Promise<{ ok: true; data: LookupMatch } | { ok: false; error: string }> {
  const since = new Date(Date.now() - LOOKUP_WINDOW_MS);
  const recent = await prisma.domainLookupLog.count({ where: { userId, createdAt: { gte: since } } });
  if (recent >= LOOKUP_LIMIT) {
    return { ok: false, error: `You can check ${LOOKUP_LIMIT} items every 10 minutes. Try again shortly.` };
  }

  const [domains, contacts, watchlist] = await Promise.all([
    prisma.officialDomain.findMany(),
    prisma.officialContact.findMany(),
    prisma.scamWatchlistEntry.findMany(),
  ]);

  const result = evaluateLookup({
    raw,
    domains: domains.map((row) => ({
      domain: row.domain,
      includesSubdomains: row.includesSubdomains,
      department: row.department,
      serviceSlug: row.serviceSlug,
      lastVerifiedAt: row.lastVerifiedAt,
    })),
    contacts: contacts.map((row) => ({
      kind: row.kind as "EMAIL" | "PHONE",
      value: row.value,
      department: row.department,
      serviceSlug: row.serviceSlug,
      label: row.label,
      lastVerifiedAt: row.lastVerifiedAt,
    })),
    watchlist: watchlist.map((row) => ({
      kind: row.kind as "DOMAIN" | "EMAIL" | "PHONE",
      value: row.value,
      reason: row.reason,
    })),
  });
  if (!result.ok) return result;

  await prisma.domainLookupLog.create({
    data: {
      userId,
      input: raw.trim().slice(0, 500),
      normalized: result.data.normalized,
      verdict: result.data.verdict,
    },
  });

  return result;
}
