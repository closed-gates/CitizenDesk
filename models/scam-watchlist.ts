// MODEL: known scam domains, emails and phones managed by admins.
import { prisma } from "@/lib/db";
import { detectLookupKind, normalizePhone } from "./scam-rules";

export const listWatchlist = () =>
  prisma.scamWatchlistEntry.findMany({ orderBy: { createdAt: "desc" } });

export async function addWatchlistEntry(input: {
  kind: "DOMAIN" | "EMAIL" | "PHONE";
  value: string;
  reason: string;
  createdBy: string;
  sourceReportId?: string | null;
}) {
  const reason = input.reason.trim();
  if (reason.length < 10) return { ok: false as const, error: "Say why this is on the watchlist, in at least 10 characters." };
  if (reason.length > 500) return { ok: false as const, error: "Keep the reason under 500 characters." };

  let value = input.value.trim().toLowerCase();
  if (input.kind === "PHONE") {
    value = normalizePhone(input.value);
    if (value.length < 10) return { ok: false as const, error: "Enter a valid phone number." };
  } else if (input.kind === "EMAIL") {
    const detected = detectLookupKind(value);
    if (!detected.ok || detected.data.kind !== "EMAIL") return { ok: false as const, error: "Enter a valid email address." };
    value = detected.data.value;
  } else {
    const detected = detectLookupKind(value.startsWith("http") ? value : `https://${value}`);
    if (!detected.ok || detected.data.kind !== "DOMAIN") return { ok: false as const, error: "Enter a valid domain." };
    value = detected.data.value;
  }

  await prisma.scamWatchlistEntry.upsert({
    where: { kind_value: { kind: input.kind, value } },
    update: { reason, sourceReportId: input.sourceReportId ?? null },
    create: {
      kind: input.kind,
      value,
      reason,
      createdBy: input.createdBy,
      sourceReportId: input.sourceReportId ?? null,
    },
  });
  return { ok: true as const };
}

export async function removeWatchlistEntry(id: string) {
  await prisma.scamWatchlistEntry.delete({ where: { id } });
}
