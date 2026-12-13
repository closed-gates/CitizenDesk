// MODEL: admin-managed official government domains and contacts for Scam Shield.
import { prisma } from "@/lib/db";
import { normalizeOfficialDomain, normalizePhone, detectLookupKind } from "./scam-rules";

export async function listOfficialDomains() {
  return prisma.officialDomain.findMany({ orderBy: [{ department: "asc" }, { domain: "asc" }] });
}

export async function listOfficialContacts() {
  return prisma.officialContact.findMany({ orderBy: [{ department: "asc" }, { kind: "asc" }, { value: "asc" }] });
}

export async function upsertOfficialDomain(input: {
  id?: string;
  domain: string;
  includesSubdomains: boolean;
  department: string;
  serviceSlug: string | null;
  lastVerifiedAt: string;
  notes: string;
}) {
  const domain = normalizeOfficialDomain(input.domain);
  if (!domain.ok) return domain;
  if (!input.department.trim()) return { ok: false as const, error: "Choose the department this domain belongs to." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.lastVerifiedAt)) return { ok: false as const, error: "Give the date this domain was last checked." };
  const data = {
    domain: domain.data,
    includesSubdomains: input.includesSubdomains,
    department: input.department.trim(),
    serviceSlug: input.serviceSlug?.trim() || null,
    lastVerifiedAt: new Date(`${input.lastVerifiedAt}T00:00:00Z`),
    notes: input.notes.trim().slice(0, 500),
  };
  try {
    if (input.id) {
      const current = await prisma.officialDomain.findUnique({ where: { id: input.id }, select: { id: true } });
      if (!current) return { ok: false as const, error: "That official domain is no longer on the list." };
      await prisma.officialDomain.update({ where: { id: input.id }, data });
    } else {
      await prisma.officialDomain.create({ data });
    }
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return { ok: false as const, error: "That domain is already on the official list." };
    }
    throw error;
  }
  return { ok: true as const };
}

export async function deleteOfficialDomain(id: string) {
  await prisma.officialDomain.delete({ where: { id } });
}

export async function upsertOfficialContact(input: {
  id?: string;
  kind: "EMAIL" | "PHONE";
  value: string;
  department: string;
  serviceSlug: string | null;
  label: string;
  lastVerifiedAt: string;
}) {
  if (!input.department.trim()) return { ok: false as const, error: "Choose the department for this contact." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.lastVerifiedAt)) return { ok: false as const, error: "Give the date this contact was last checked." };
  let value = input.value.trim().toLowerCase();
  if (input.kind === "EMAIL") {
    const detected = detectLookupKind(value);
    if (!detected.ok || detected.data.kind !== "EMAIL") return { ok: false as const, error: "Enter a valid official email address." };
    value = detected.data.value;
  } else {
    value = normalizePhone(input.value);
    if (value.length < 10) return { ok: false as const, error: "Enter a valid official phone number." };
  }
  const data = {
    kind: input.kind,
    value,
    department: input.department.trim(),
    serviceSlug: input.serviceSlug?.trim() || null,
    label: input.label.trim().slice(0, 120),
    lastVerifiedAt: new Date(`${input.lastVerifiedAt}T00:00:00Z`),
  };
  if (input.id) await prisma.officialContact.update({ where: { id: input.id }, data });
  else await prisma.officialContact.create({ data });
  return { ok: true as const };
}

export async function deleteOfficialContact(id: string) {
  await prisma.officialContact.delete({ where: { id } });
}
