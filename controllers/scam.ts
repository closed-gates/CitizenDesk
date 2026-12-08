// CONTROLLER: page loaders for Scam Shield.
import { notFound } from "next/navigation";
import { listMyScamReports, listPendingScamReports } from "@/models/scam-report";
import { listWatchlist } from "@/models/scam-watchlist";
import { listOfficialContacts, listOfficialDomains } from "@/models/official-domain";
import { listGrievanceOffices } from "@/models/complaint";
import { listDepartments } from "@/models/department-record";
import { listForms } from "@/models/service-form";
import { listAllOffices } from "@/models/office";
import { canManageScamLists, canUseScamShield } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadScamShieldPage() {
  const profile = await requireProfile();
  if (!canUseScamShield(profile)) notFound();
  return {
    viewer: { name: profile.name, role: profile.role },
    canManage: canManageScamLists(profile),
    myReports: profile.role === "CITIZEN" ? await listMyScamReports(profile.userId) : [],
  };
}

export async function loadScamManagePage() {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) notFound();
  const [domains, contacts, watchlist, reports, grievance, departments, forms, offices] = await Promise.all([
    listOfficialDomains(),
    listOfficialContacts(),
    listWatchlist(),
    listPendingScamReports(),
    listGrievanceOffices(),
    listDepartments(),
    listForms(true),
    listAllOffices(),
  ]);
  return {
    viewer: { name: profile.name, role: profile.role },
    domains,
    contacts,
    watchlist,
    reports,
    grievance,
    departments,
    services: forms.map((form) => ({ slug: form.slug, title: form.title, department: form.department })),
    offices: offices.map((office) => ({ id: office.id, name: office.name, department: office.department })),
  };
}

export type ScamShieldData = Awaited<ReturnType<typeof loadScamShieldPage>>;
export type ScamManageData = Awaited<ReturnType<typeof loadScamManagePage>>;
