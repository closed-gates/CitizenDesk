// CONTROLLER: citizen vault loader. The current form list is the only source of upload types.
import { notFound } from "next/navigation";
import { findForm, listForms } from "@/models/service-form";
import { encryptedVaultFile, listVaultDocuments, listVaultDocumentsForRecovery, wrappedVaultKey } from "@/models/vault";
import { canSaveProgress, isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";
import { unwrapVaultKey } from "@/lib/vault-key";

export async function loadVault() {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) notFound();
  const forms = await listForms();
  return {
    name: profile.name,
    types: forms.flatMap(form => form.documents.map(({ key, name }) => ({ formSlug: form.slug, formTitle: form.title, key, name }))),
    documents: await listVaultDocuments(profile.userId),
  };
}

export async function loadEncryptedVaultFile(formSlug: string, documentKey: string) {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) notFound();
  const form = await findForm(formSlug);
  if (!form?.documents.some(item => item.key === documentKey)) notFound();
  return encryptedVaultFile(profile.userId, formSlug, documentKey);
}

export async function loadVaultEncryptionKey(formSlug: string, documentKey: string) {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) notFound();
  const form = await findForm(formSlug);
  if (!form?.documents.some(item => item.key === documentKey)) notFound();
  const wrapped = await wrappedVaultKey(profile.userId, formSlug, documentKey);
  return wrapped ? unwrapVaultKey(wrapped) : null;
}

export async function loadVaultRecoveryList() {
  const profile = await requireProfile();
  if (!isActiveAdmin(profile)) notFound();
  const forms = new Map((await listForms()).map(form => [form.slug, new Map(form.documents.map(doc => [doc.key, doc.name]))]));
  const documents = await listVaultDocumentsForRecovery();
  return {
    name: profile.name,
    documents: documents.map(file => ({ ...file, documentName: forms.get(file.formSlug)?.get(file.documentKey) ?? file.documentKey })),
  };
}

export type VaultRecoveryPageData = Awaited<ReturnType<typeof loadVaultRecoveryList>>;

