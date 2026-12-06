"use server";
// Every action rechecks citizen identity and that the type remains on a published form.
import { revalidatePath } from "next/cache";
import { findForm } from "@/models/service-form";
import { recordVaultRecovery, removeVaultDocument, restoreDeletedVaultDocument, storeVaultDocument } from "@/models/vault";
import { setSavedChecklistDocumentChecked } from "@/models/service";
import { canSaveProgress, isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";
import { cleanFileName } from "@/models/upload";
import { wrapVaultKey } from "@/lib/vault-key";

export type VaultActionState = { error?: string; savedAt?: string } | null;

async function target(formSlug: string, documentKey: string) {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return null;
  const form = await findForm(formSlug);
  const document = form?.documents.find(item => item.key === documentKey);
  return form && document ? { profile, form, document } : null;
}

export async function saveVaultDocument(_previous: VaultActionState, data: FormData): Promise<VaultActionState> {
  const formSlug = String(data.get("form") ?? "");
  const documentKey = String(data.get("document") ?? "");
  const item = await target(formSlug, documentKey);
  if (!item) return { error: "Choose a document type that is still listed on a published form." };
  const file = data.get("ciphertext");
  const salt = String(data.get("salt") ?? "");
  const iv = String(data.get("iv") ?? "");
  const rawKey = String(data.get("vaultKey") ?? "");
  const size = Number(data.get("size"));
  if (!(file instanceof File) || file.size < 17 || file.size > 5 * 1024 * 1024 + 16 || !Number.isInteger(size) || size < 1 || size > 5 * 1024 * 1024 || file.size !== size + 16 || !/^[A-Za-z0-9_-]{20,32}$/.test(salt) || !/^[A-Za-z0-9_-]{14,20}$/.test(iv) || !/^[A-Za-z0-9_-]{43}$/.test(rawKey))
    return { error: "The encrypted file could not be saved. Choose a file under 5 MB and try again." };
  await storeVaultDocument({
    userId: item.profile.userId, formSlug, documentKey, fileName: cleanFileName(String(data.get("fileName") ?? "document")),
    contentType: String(data.get("contentType") ?? "application/octet-stream").slice(0, 100),
    size, salt, iv, wrappedKey: wrapVaultKey(rawKey), bytes: new Uint8Array(await file.arrayBuffer()),
  });
  await setSavedChecklistDocumentChecked(item.profile.userId, formSlug, documentKey, true);
  revalidatePath("/vault");
  revalidatePath(`/forms/${formSlug}`);
  revalidatePath(`/checklist/${formSlug}`);
  revalidatePath("/dashboard");
  return { savedAt: new Date().toISOString() };
}

export async function deleteVaultDocument(data: FormData) {
  const formSlug = String(data.get("form") ?? "");
  const documentKey = String(data.get("document") ?? "");
  const item = await target(formSlug, documentKey);
  if (!item) return;
  await removeVaultDocument(item.profile.userId, formSlug, documentKey);
  await setSavedChecklistDocumentChecked(item.profile.userId, formSlug, documentKey, false);
  revalidatePath("/vault");
  revalidatePath(`/forms/${formSlug}`);
  revalidatePath(`/checklist/${formSlug}`);
  revalidatePath("/dashboard");
}

export async function restoreVaultDocumentForCitizen(input: { citizenId: string; formSlug: string; documentKey: string; reason: string }) {
  const admin = await requireProfile();
  if (!isActiveAdmin(admin)) return { error: "Only an active admin can restore vault documents." } as const;
  const reason = input.reason.trim();
  if (reason.length < 10 || reason.length > 500) return { error: "Give a recovery reason between 10 and 500 characters." } as const;
  const form = await findForm(input.formSlug);
  if (!form?.documents.some(document => document.key === input.documentKey)) return { error: "This document type is no longer available." } as const;
  const restored = await restoreDeletedVaultDocument(input.citizenId, input.formSlug, input.documentKey).catch(() => false);
  if (!restored) return { error: "The encrypted document could not be restored. It may no longer exist in storage." } as const;
  await recordVaultRecovery({ adminId: admin.userId, citizenId: input.citizenId, formSlug: input.formSlug, documentKey: input.documentKey, reason });
  await setSavedChecklistDocumentChecked(input.citizenId, input.formSlug, input.documentKey, true);
  revalidatePath("/vault/recovery");
  revalidatePath("/vault");
  revalidatePath(`/forms/${input.formSlug}`);
  revalidatePath(`/checklist/${input.formSlug}`);
  revalidatePath("/dashboard");
  return { restored: true } as const;
}
