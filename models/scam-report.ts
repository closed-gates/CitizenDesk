// MODEL: citizen scam reports and admin review.
import { prisma } from "@/lib/db";
import { detectLookupKind, normalizePhone } from "./scam-rules";
import { addWatchlistEntry } from "./scam-watchlist";

export const listPendingScamReports = () =>
  prisma.scamReport.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } });

export const listMyScamReports = (userId: string) =>
  prisma.scamReport.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20 });

export async function createScamReport(userId: string, raw: { kind: string; value: string; description: string }) {
  const description = raw.description.trim();
  if (description.length < 20) return { ok: false as const, error: "Describe the suspected scam in at least 20 characters." };
  if (description.length > 2000) return { ok: false as const, error: "Keep the description under 2,000 characters." };

  const kind = raw.kind === "EMAIL" || raw.kind === "PHONE" || raw.kind === "DOMAIN" || raw.kind === "OTHER" ? raw.kind : null;
  if (!kind) return { ok: false as const, error: "Choose what you are reporting." };

  let value = raw.value.trim();
  if (!value) return { ok: false as const, error: "Enter the website, email, or phone you want to report." };
  if (kind === "EMAIL") {
    const detected = detectLookupKind(value);
    if (!detected.ok || detected.data.kind !== "EMAIL") return { ok: false as const, error: "Enter a valid email address." };
    value = detected.data.value;
  } else if (kind === "PHONE") {
    value = normalizePhone(value);
    if (value.length < 10) return { ok: false as const, error: "Enter a valid phone number." };
  } else if (kind === "DOMAIN") {
    const detected = detectLookupKind(value.startsWith("http") ? value : `https://${value}`);
    if (!detected.ok || detected.data.kind !== "DOMAIN") return { ok: false as const, error: "Enter a valid website or domain." };
    value = detected.data.value;
  } else {
    value = value.slice(0, 300);
  }

  const report = await prisma.scamReport.create({
    data: { userId, kind, value, description },
  });
  return { ok: true as const, id: report.id };
}

export async function reviewScamReport(input: {
  id: string;
  decision: "approve" | "reject";
  reviewerId: string;
  watchlistReason?: string;
}) {
  const report = await prisma.scamReport.findUnique({ where: { id: input.id } });
  if (!report || report.status !== "PENDING") return { ok: false as const, error: "This report was already reviewed." };

  if (input.decision === "reject") {
    await prisma.scamReport.update({
      where: { id: report.id },
      data: { status: "REJECTED", reviewedBy: input.reviewerId, reviewedAt: new Date() },
    });
    return { ok: true as const };
  }

  if (report.kind === "DOMAIN" || report.kind === "EMAIL" || report.kind === "PHONE") {
    const added = await addWatchlistEntry({
      kind: report.kind,
      value: report.value,
      reason: (input.watchlistReason ?? report.description).trim(),
      createdBy: input.reviewerId,
      sourceReportId: report.id,
    });
    if (!added.ok) return added;
  }

  await prisma.scamReport.update({
    where: { id: report.id },
    data: { status: "APPROVED", reviewedBy: input.reviewerId, reviewedAt: new Date() },
  });
  return { ok: true as const };
}
