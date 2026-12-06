import { notFound } from "next/navigation";
import { catalogScope } from "@/models/roles";
import { getManagedFeeSchedule, listManagedFeeServices } from "@/models/fee-schedules";
import { requireProfile } from "./session";

export async function requireFeeManager() {
  const profile = await requireProfile();
  const scope = catalogScope(profile);
  if (scope === undefined) notFound();
  return { profile, scope };
}

export async function loadFeeManagement(params: Promise<{ edit?: string; add?: string }>) {
  const { profile, scope } = await requireFeeManager();
  const { edit, add } = await params;
  const services = await listManagedFeeServices(scope);
  const entry = edit ? await getManagedFeeSchedule(edit, scope) : null;
  if (edit && !entry) notFound();
  return {
    viewer: { name: profile.name, role: profile.role }, scope,
    editing: Boolean(edit) || add === "1", creating: !edit, entry, services,
  };
}
export type FeeManagementData = Awaited<ReturnType<typeof loadFeeManagement>>;
