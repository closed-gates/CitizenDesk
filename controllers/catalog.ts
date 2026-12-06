import { notFound } from "next/navigation";
import { CATEGORIES } from "@/models/directory";
import { listDepartments } from "@/models/department-record";
import { catalogScope } from "@/models/roles";
import { managementEntry, managementList } from "@/models/service-form";
import { requireProfile } from "./session";

export async function requireCatalogManager() {
  const profile = await requireProfile();
  const scope = catalogScope(profile);
  if (scope === undefined) notFound();
  return { profile, scope };
}

export async function loadCatalog(params: Promise<{ edit?: string; add?: string }>) {
  const { profile, scope } = await requireCatalogManager();
  const { edit, add } = await params;
  const entry = edit ? await managementEntry(edit, scope) : null;
  if (edit && !entry) notFound();
  return {
    viewer: { name: profile.name, role: profile.role }, services: await managementList(scope),
    editing: !!edit || add === "1", entry, categories: CATEGORIES, departments: scope ? [scope] : await listDepartments(),
  };
}

export type CatalogPage = Awaited<ReturnType<typeof loadCatalog>>;
