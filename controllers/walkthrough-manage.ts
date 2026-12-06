// CONTROLLER: loaders for creating and editing walkthrough guides.
// Citizens and unapproved employees get 404. Employees are limited to their department.
import { notFound } from "next/navigation";
import { listDepartments } from "@/models/department-record";
import { CATEGORIES } from "@/models/directory";
import { catalogScope } from "@/models/roles";
import {
  getWalkthroughRecord,
  listManagedWalkthroughs,
  listServicesWithoutWalkthrough,
} from "@/models/walkthrough-record";
import { requireProfile } from "./session";

export async function requireWalkthroughManager() {
  const profile = await requireProfile();
  const scope = catalogScope(profile);
  if (scope === undefined) notFound();
  return { profile, scope };
}

export async function loadWalkthroughManagement(params: Promise<{ edit?: string; add?: string; error?: string }>) {
  const { profile, scope } = await requireWalkthroughManager();
  const { edit, add, error } = await params;
  const guide = edit ? await getWalkthroughRecord(edit) : null;
  if (edit && (!guide || (scope !== null && guide.department !== scope))) notFound();

  const services = guide
    ? [{ slug: guide.slug, name: guide.serviceName, category: guide.category }]
    : (await listServicesWithoutWalkthrough(scope)).map((service) => ({
        slug: service.slug,
        name: service.name,
        category: service.category,
      }));

  return {
    viewer: { name: profile.name, role: profile.role },
    scopeLabel: scope,
    editing: Boolean(edit) || add === "1",
    creating: !guide,
    guide,
    services,
    categories: CATEGORIES,
    departments: scope ? [scope] : await listDepartments(),
    guides: edit || add === "1" ? [] : await listManagedWalkthroughs(scope),
    notice: error === "1" ? "That guide is not in your department." : null,
  };
}

export type WalkthroughManagementData = Awaited<ReturnType<typeof loadWalkthroughManagement>>;
