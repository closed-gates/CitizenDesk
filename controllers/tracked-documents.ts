"use server";

import { revalidatePath } from "next/cache";
import {
  createTrackedDocument,
  deleteTrackedDocument,
  listTrackedDocuments,
  renewTrackedDocument,
  updateTrackedDocument,
} from "@/models/tracked-document";
import type { DocumentKind } from "@/models/notification-rules";
import { canSaveProgress } from "@/models/roles";
import { getSessionProfile, requireProfile } from "./session";

export async function loadTrackedDocumentsPage() {
  const { user, profile } = await getSessionProfile();
  if (!profile || !canSaveProgress(profile)) return { forbidden: true as const, name: user.name, rows: [] };
  return { forbidden: false as const, name: user.name, rows: await listTrackedDocuments(user.id) };
}

function readDoc(formData: FormData) {
  return {
    type: String(formData.get("type") ?? "CUSTOM") as DocumentKind,
    title: String(formData.get("title") ?? ""),
    reference: String(formData.get("reference") ?? ""),
    issueOn: String(formData.get("issueOn") ?? ""),
    expiryOn: String(formData.get("expiryOn") ?? ""),
  };
}

export async function createTrackedDocumentAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  await createTrackedDocument({ userId: profile.userId, ...readDoc(formData) });
  revalidatePath("/documents");
  revalidatePath("/dashboard");
}

export async function updateTrackedDocumentAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  const id = String(formData.get("id") ?? "");
  await updateTrackedDocument(profile.userId, id, readDoc(formData));
  revalidatePath("/documents");
  revalidatePath("/dashboard");
}

export async function renewTrackedDocumentAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  const id = String(formData.get("id") ?? "");
  await renewTrackedDocument(profile.userId, id, readDoc(formData));
  revalidatePath("/documents");
  revalidatePath("/dashboard");
}

export async function deleteTrackedDocumentAction(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  await deleteTrackedDocument(profile.userId, String(formData.get("id") ?? ""));
  revalidatePath("/documents");
  revalidatePath("/dashboard");
}
