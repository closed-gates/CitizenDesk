// CONTROLLER: page loaders for the Office Locator & Routing system and Office Management.

import { notFound } from "next/navigation";
import { autocompleteLocation, isGeoapifyConfigured } from "@/lib/geoapify";
import { listDepartments } from "@/models/department-record";
import {
  getManagedOffice,
  listAllOffices,
  listLocatorServices,
  listManagedOffices,
  listOfficesForService,
  listServicesForOfficeForm,
} from "@/models/office";
import { canOpenAppointments, officeManagementScope } from "@/models/roles";
import { getSessionProfile, requireProfile } from "./session";

export async function loadLocationSuggestions(query: string) {
  const { user } = await getSessionProfile();
  if (!user) return { authorized: false as const, suggestions: [], error: "Unauthorized" };
  const result = await autocompleteLocation(query);
  if (!result.ok) return { authorized: true as const, suggestions: [], error: result.error };
  return { authorized: true as const, suggestions: result.data };
}

export async function loadOfficeLocator(params: Promise<{ service?: string; office?: string }>) {
  const profile = await requireProfile();
  const { service: requestedSlug, office: requestedOfficeId } = await params;

  const services = await listLocatorServices();
  const selectedService = requestedSlug ? (services.find((s) => s.slug === requestedSlug) ?? null) : null;

  const offices = selectedService
    ? await listOfficesForService(selectedService.slug, selectedService.department)
    : await listAllOffices();

  return {
    viewer: { name: profile.name, role: profile.role },
    canManage: officeManagementScope(profile) !== undefined,
    canAppointments: canOpenAppointments(profile),
    geoapifyConfigured: isGeoapifyConfigured(),
    selectedService,
    selectedOfficeId: requestedOfficeId ?? null,
    offices,
  };
}

export async function loadOfficeManagement(params: Promise<{ edit?: string; add?: string }>) {
  const profile = await requireProfile();
  const scope = officeManagementScope(profile);
  if (scope === undefined) notFound();

  const { edit, add } = await params;
  const [offices, services, office] = await Promise.all([
    listManagedOffices(scope),
    listServicesForOfficeForm(scope),
    edit ? getManagedOffice(edit, scope) : Promise.resolve(null),
  ]);

  if (edit && !office) notFound();

  return {
    viewer: { name: profile.name, role: profile.role },
    scope,
    editing: Boolean(edit || add === "1"),
    office,
    offices,
    services,
    departments: scope ? [scope] : await listDepartments(),
    geoapifyConfigured: isGeoapifyConfigured(),
  };
}

export type OfficeLocatorData = Awaited<ReturnType<typeof loadOfficeLocator>>;
export type OfficeManagementData = Awaited<ReturnType<typeof loadOfficeManagement>>;
