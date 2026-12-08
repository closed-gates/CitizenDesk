"use server";
// CONTROLLER: filing and updating complaints. Every export re-checks the session and role.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmail } from "@/lib/email";
import {
  createComplaint,
  getComplaintForViewer,
  transitionComplaint,
  updateComplaintLetters,
} from "@/models/complaint";
import { findProfileEmail } from "@/models/profile";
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

  await sendEmail(
    profile.email,
    "CitizenDesk complaint received",
    `Your complaint was received.\n\nReference: ${saved.reference}\n\nSign in to CitizenDesk to track its status. This message does not include the complaint details.`,
  );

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

  const email = await findProfileEmail(saved.userId);
  if (email) {
    await sendEmail(
      email,
      "CitizenDesk complaint update",
      `Your complaint ${saved.reference} is now ${STATUS_LABELS[toStatus]}.\n\nSign in to CitizenDesk for details. This message does not include the complaint contents.`,
    );
  }

  revalidatePath("/complaints");
  revalidatePath(`/complaints/${id}`);
  revalidatePath("/dashboard");
  return { savedAt: new Date().toISOString() };
}
