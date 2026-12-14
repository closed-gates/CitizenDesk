"use server";
// CONTROLLER: Scam Shield lookups, reports, and admin list maintenance.

import { revalidatePath } from "next/cache";
import { runDomainLookup } from "@/models/domain-lookup";
import {
  deleteOfficialContact,
  deleteOfficialDomain,
  upsertOfficialContact,
  upsertOfficialDomain,
} from "@/models/official-domain";
import { createScamReport, reviewScamReport } from "@/models/scam-report";
import { addWatchlistEntry, removeWatchlistEntry } from "@/models/scam-watchlist";
import { clearGrievanceOffice, setGrievanceOffice } from "@/models/complaint";
import { canManageScamLists, canUseScamShield } from "@/models/roles";
import { requireProfile } from "./session";
import type { DraftState } from "./types";

export type LookupState = {
  error?: string;
  savedAt?: string;
  verdict?: "VERIFIED" | "SCAM";
  kind?: string;
  normalized?: string;
  department?: string;
  serviceSlug?: string | null;
  lastVerifiedAt?: string;
  knownScam?: boolean;
  scamReason?: string;
  message?: string;
} | null;

export async function checkSourceAction(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const profile = await requireProfile();
  if (!canUseScamShield(profile)) return { error: "Sign in to check a website or domain." };
  const result = await runDomainLookup(profile.userId, String(formData.get("query") ?? ""));
  if (!result.ok) return { error: result.error };
  if (result.data.kind !== "DOMAIN") {
    return { error: "Enter a website or domain, for example epassport.gov.bd." };
  }
  return {
    savedAt: new Date().toISOString(),
    verdict: result.data.verdict,
    kind: result.data.kind,
    normalized: result.data.normalized,
    department: result.data.department,
    serviceSlug: result.data.serviceSlug,
    lastVerifiedAt: result.data.lastVerifiedAt?.toISOString().slice(0, 10),
    knownScam: result.data.knownScam,
    scamReason: result.data.scamReason,
    message: result.data.message,
  };
}

export async function reportScamAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canUseScamShield(profile)) return { error: "Sign in to report a suspected scam." };
  const saved = await createScamReport(profile.userId, {
    kind: String(formData.get("kind") ?? ""),
    value: String(formData.get("value") ?? ""),
    description: String(formData.get("description") ?? ""),
  });
  if (!saved.ok) return { error: saved.error };
  revalidatePath("/scam");
  revalidatePath("/scam/manage");
  return { savedAt: new Date().toISOString() };
}

export async function saveOfficialDomainAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return { error: "Only admins can edit the official domain list." };
  const saved = await upsertOfficialDomain({
    id: String(formData.get("id") ?? "") || undefined,
    domain: String(formData.get("domain") ?? ""),
    includesSubdomains: formData.get("includesSubdomains") === "on",
    department: String(formData.get("department") ?? ""),
    serviceSlug: String(formData.get("serviceSlug") ?? "") || null,
    lastVerifiedAt: String(formData.get("lastVerifiedAt") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!saved.ok) return { error: saved.error };
  revalidatePath("/scam/manage");
  revalidatePath("/scam");
  return { savedAt: new Date().toISOString() };
}

export async function deleteOfficialDomainAction(formData: FormData) {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return;
  await deleteOfficialDomain(String(formData.get("id") ?? ""));
  revalidatePath("/scam/manage");
}

export async function saveOfficialContactAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return { error: "Only admins can edit official contacts." };
  const kind = String(formData.get("kind") ?? "");
  if (kind !== "EMAIL" && kind !== "PHONE") return { error: "Choose email or phone." };
  const saved = await upsertOfficialContact({
    id: String(formData.get("id") ?? "") || undefined,
    kind,
    value: String(formData.get("value") ?? ""),
    department: String(formData.get("department") ?? ""),
    serviceSlug: String(formData.get("serviceSlug") ?? "") || null,
    label: String(formData.get("label") ?? ""),
    lastVerifiedAt: String(formData.get("lastVerifiedAt") ?? ""),
  });
  if (!saved.ok) return { error: saved.error };
  revalidatePath("/scam/manage");
  return { savedAt: new Date().toISOString() };
}

export async function deleteOfficialContactAction(formData: FormData) {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return;
  await deleteOfficialContact(String(formData.get("id") ?? ""));
  revalidatePath("/scam/manage");
}

export async function addWatchlistAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return { error: "Only admins can edit the scam watchlist." };
  const kind = String(formData.get("kind") ?? "");
  if (kind !== "DOMAIN" && kind !== "EMAIL" && kind !== "PHONE") return { error: "Choose domain, email, or phone." };
  const saved = await addWatchlistEntry({
    kind,
    value: String(formData.get("value") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    createdBy: profile.userId,
  });
  if (!saved.ok) return { error: saved.error };
  revalidatePath("/scam/manage");
  return { savedAt: new Date().toISOString() };
}

export async function removeWatchlistAction(formData: FormData) {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return;
  await removeWatchlistEntry(String(formData.get("id") ?? ""));
  revalidatePath("/scam/manage");
}

export async function reviewScamReportAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return { error: "Only admins can review scam reports." };
  const decision = String(formData.get("decision") ?? "");
  if (decision !== "approve" && decision !== "reject") return { error: "Choose approve or reject." };
  const saved = await reviewScamReport({
    id: String(formData.get("id") ?? ""),
    decision,
    reviewerId: profile.userId,
    watchlistReason: String(formData.get("watchlistReason") ?? ""),
  });
  if (!saved.ok) return { error: saved.error };
  revalidatePath("/scam/manage");
  return { savedAt: new Date().toISOString() };
}

export async function saveGrievanceOfficeAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canManageScamLists(profile)) return { error: "Only admins can set grievance offices." };
  const department = String(formData.get("department") ?? "");
  const officeId = String(formData.get("officeId") ?? "");
  if (!department) return { error: "Choose a department." };
  if (!officeId) {
    await clearGrievanceOffice(department);
  } else {
    const saved = await setGrievanceOffice(department, officeId);
    if (!saved.ok) return { error: saved.error };
  }
  revalidatePath("/scam/manage");
  return { savedAt: new Date().toISOString() };
}
