import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { FormDefinition } from "./application-form";
import type { CatalogEntry } from "./catalog-rules";
import type { Department } from "./departments";
import { removeVaultDocumentTypes } from "./vault";

type FormRow = { slug: string; department: string; definition: unknown };

export function readForm(row: FormRow): FormDefinition {
  return { ...(row.definition as CatalogEntry["definition"]), slug: row.slug, department: row.department as Department };
}

export async function findForm(slug: string, includeArchived = false) {
  const row = await prisma.serviceForm.findUnique({
    where: { slug, service: includeArchived ? undefined : { archived: false } },
  });
  return row ? readForm(row) : null;
}

export async function listForms(includeArchived = false) {
  const rows = await prisma.serviceForm.findMany({
    where: { service: includeArchived ? undefined : { archived: false } }, orderBy: { service: { name: "asc" } },
  });
  return rows.map(readForm);
}

// null scope is granted only to active admins by the controller.
export function managementList(department: string | null) {
  return prisma.service.findMany({
    where: { archived: false, form: { is: { department: department ?? undefined } } },
    select: { slug: true, name: true }, orderBy: { name: "asc" },
  });
}

export async function managementEntry(slug: string, department: string | null): Promise<CatalogEntry | null> {
  const row = await prisma.service.findUnique({
    where: { slug, archived: false, form: { is: { department: department ?? undefined } } }, include: { form: true },
  });
  if (!row?.form) return null;
  return {
    slug, name: row.name, summary: row.summary, category: row.category as CatalogEntry["category"], agency: row.agency,
    sourceUrl: row.sourceUrl, verifiedAt: row.verifiedAt?.toISOString().slice(0, 10) ?? null,
    sourceLinks: row.sourceLinks as CatalogEntry["sourceLinks"], department: row.form.department as Department,
    definition: row.form.definition as CatalogEntry["definition"],
  };
}

export async function saveCatalogEntry(entry: CatalogEntry, creating: boolean, scope: string | null) {
  const { slug, department, definition, verifiedAt, ...service } = entry;
  if (!await prisma.department.findUnique({ where: { name: department }, select: { name: true } })) return false;
  if (scope !== null && scope !== department) return false;
  const data = { ...service, verifiedAt: verifiedAt ? new Date(verifiedAt) : null };
  if (creating) {
    await prisma.service.create({ data: { ...data, slug, form: { create: { department, definition } } } });
  } else {
    const retired = await prisma.$transaction(async tx => {
      const previous = await tx.serviceForm.findUniqueOrThrow({
        where: { slug, department: scope ?? undefined },
      });
      // Older applications predate snapshots. Preserve their original form before the first edit.
      await tx.application.updateMany({
        where: { formSlug: slug, status: { not: "DRAFT" }, submittedForm: { equals: Prisma.DbNull } },
        data: { submittedForm: readForm(previous) },
      });
      await tx.service.update({
        where: { slug, archived: false, form: { is: { department: scope ?? undefined } } },
        data: { ...data, form: { update: { definition, department } } },
      });
      const kept = new Set(definition.documents.map(document => document.key));
      return (previous.definition as CatalogEntry["definition"]).documents.map(document => document.key).filter(key => !kept.has(key));
    });
    if (retired.length) await removeVaultDocumentTypes(slug, retired);
  }
  return true;
}

export async function withdrawCatalogEntry(slug: string, department: string | null) {
  const result = await prisma.service.updateMany({
    where: { slug, archived: false, form: { is: { department: department ?? undefined } } }, data: { archived: true },
  });
  if (result.count === 1) await removeVaultDocumentTypes(slug);
  return result.count === 1;
}
