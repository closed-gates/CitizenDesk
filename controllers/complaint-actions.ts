"use server";
// CONTROLLER: filing and updating complaints. Every export re-checks the session and role.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createComplaint,
  getComplaintForViewer,
  transitionComplaint,
  updateComplaintLetters,
} from "@/models/complaint";
import { enqueueNotification } from "@/models/notification-outbox";
import { canFileComplaint, canOpenComplaints, isActiveAdmin } from "@/models/roles";
import { STATUS_LABELS, type ComplaintStatus } from "@/models/scam-rules";
import { requireProfile } from "./session";
import type { DraftState } from "./types";

export async function fileComplaintAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canFileComplaint(profile)) return { error: "Only citizen accounts can file a complaint." };

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
  const fileBytes = await Promise.all(
    files.map(async (file) => ({
      bytes: new Uint8Array(await file.arrayBuffer()),
      fileName: file.name,
    })),
  );

  const saved = await createComplaint({
    userId: profile.userId,
    citizenName: profile.name,
    citizenEmail: profile.email,
    category: String(formData.get("category") ?? ""),
    serviceSlug: String(formData.get("serviceSlug") ?? "") || null,
    officeId: String(formData.get("officeId") ?? "") || null,
    incidentOn: String(formData.get("incidentOn") ?? ""),
    description: String(formData.get("description") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    anonymous: formData.get("anonymous") === "on",
    evidenceLinks: String(formData.get("evidenceLinks") ?? "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean),
    files: fileBytes,
  });
  if (!saved.ok) return { error: saved.error };

  await enqueueNotification({
    userId: profile.userId,
    channel: "PUSH",
    notificationType: "APPLICATION_STATUS_UPDATE",
    sourceKind: "complaint",
    sourceId: saved.id,
    dueAt: new Date(),
    payload: {
      title: "Complaint received",
      body: `Reference ${saved.reference}. Sign in to track status.`,
    },
  });

  revalidatePath("/complaints");
  revalidatePath("/dashboard");
  redirect(`/complaints/${saved.id}`);
}

export async function updateLetterAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canFileComplaint(profile)) return { error: "Only the citizen who filed the complaint can edit the letter." };
  const id = String(formData.get("id") ?? "");
  const saved = await updateComplaintLetters(
    id,
    profile.userId,
    String(formData.get("letterEn") ?? ""),
    String(formData.get("letterBn") ?? ""),
  );
  if (!saved.ok) return { error: saved.error };
  revalidatePath(`/complaints/${id}`);
  return { savedAt: new Date().toISOString() };
}

export async function changeComplaintStatusAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canOpenComplaints(profile)) return { error: "You cannot update this complaint." };

  const id = String(formData.get("id") ?? "");
  const visible = await getComplaintForViewer(id, {
    userId: profile.userId,
    role: profile.role,
    department: profile.department,
    isAdmin: isActiveAdmin(profile),
  });
  if (!visible) return { error: "That complaint was not found." };
  if (canFileComplaint(profile) && !visible.canCitizenAct) return { error: "You can only update your own complaint." };
  if (!canFileComplaint(profile) && !visible.canStaffAct) return { error: "This complaint is not routed to your office." };

  const toStatus = String(formData.get("status") ?? "") as ComplaintStatus;
  const actor = canFileComplaint(profile) ? "citizen" : isActiveAdmin(profile) ? "admin" : "staff";
  const saved = await transitionComplaint({
    id,
    toStatus,
    note: String(formData.get("note") ?? ""),
    actorId: profile.userId,
    actor,
  });
  if (!saved.ok) return { error: saved.error };

  await enqueueNotification({
    userId: saved.userId,
    channel: "PUSH",
    notificationType: "APPLICATION_STATUS_UPDATE",
    sourceKind: "complaint",
      sourceId: `${id}:${toStatus}`,
    dueAt: new Date(),
    payload: {
      title: "Complaint update",
      body: `${saved.reference} is now ${STATUS_LABELS[toStatus]}.`,
    },
  });

  revalidatePath("/complaints");
  revalidatePath(`/complaints/${id}`);
  revalidatePath("/dashboard");
  return { savedAt: new Date().toISOString() };
}
