"use server";
// CONTROLLER: a citizen saving, submitting and following up an application. Every export is a
// public endpoint: each one re-checks who is asking.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bookVisit, ensureMyApplication, saveMyValues, submitApplication } from "@/models/application";
import { listDocuments, removeDocument, removeDocumentsExcept, storeDocument } from "@/models/application-document";
import { applicableDocuments, cleanDraft, missingDocuments } from "@/models/application-form";
import { canCitizenEdit, todayInDhaka, validateVisitDate } from "@/models/application-workflow";
import { notifyApplicationSubmitted } from "@/models/notification-events";
import { findForm } from "@/models/service-form";
import { loadPublishedForm } from "./forms";
import { canSaveProgress } from "@/models/roles";
import { checkUpload, cleanFileName } from "@/models/upload";
import { requireProfile } from "./session";
import { citizenHasDocument, storeVaultDocument } from "@/models/vault";
import { setSavedChecklistDocumentChecked } from "@/models/service";
import { wrapVaultKey } from "@/lib/vault-key";
import type { DraftState } from "./types";

export async function saveDraftAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return { error: "Only citizen accounts can fill in application forms." };

  const form = await loadPublishedForm(String(formData.get("form") ?? ""));
  if (!form) return { error: "This form is no longer available." };
  if (form.agencyLookup) return { error: "Use the official agency lookup to retrieve your result." };

  const { values, missing, invalid } = cleanDraft(form, Object.fromEntries(formData));
  if (invalid.length) return { error: `Check the format of: ${invalid.join(", ")}.` };

  if (!(await saveMyValues(profile.userId, form.slug, values)))
    return { error: "This application has been submitted and can no longer be changed." };
  const savedAt = new Date().toISOString();
  if (formData.get("intent") !== "submit") return { missing, savedAt };

  if (missing.length) return { missing, savedAt, error: "Fill in every required field before you submit." };

  // Every required document that applies to these answers must be uploaded; uploads for documents
  // the answers no longer need are removed, so the reviewer sees exactly the checklist.
  const application = await ensureMyApplication(profile.userId, form.slug);
  const uploaded = (await listDocuments(application.id)).map((d) => d.documentKey);
  const missingDocs = missingDocuments(form, values, uploaded);
  if (missingDocs.length)
    return { savedAt, error: `Upload these documents before you submit: ${missingDocs.join(", ")}.` };
  await removeDocumentsExcept(
    application.id,
    applicableDocuments(form, values).map((d) => d.key),
  );

  if (!(await submitApplication(profile.userId, form)))
    return { error: "This application has already been submitted." };
  await notifyApplicationSubmitted({
    userId: profile.userId,
    applicationId: application.id,
    serviceName: form.title,
    formSlug: form.slug,
  });
  revalidatePath("/dashboard");
  revalidatePath("/applications");
  redirect(`/forms/${form.slug}`);
}

export async function bookVisitAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const profile = await requireProfile();
  const day = validateVisitDate(String(formData.get("visitDate") ?? ""), todayInDhaka());
  if (!day.ok) return { error: day.error };

  if (!(await bookVisit(String(formData.get("application") ?? ""), profile.userId, day.data)))
    return { error: "This application is not waiting for a visit date." };
  revalidatePath(`/forms/${String(formData.get("form") ?? "")}`);
  revalidatePath("/dashboard");
  return { savedAt: new Date().toISOString() };
}

// Finds the citizen's editable application and the document being changed, or says why not.
async function documentTarget(formData: FormData) {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return { error: "Only citizen accounts can upload documents." } as const;
  const form = await findForm(String(formData.get("form") ?? ""));
  const document = form?.documents.find((d) => d.key === formData.get("document"));
  if (!form || form.agencyLookup || !document) return { error: "This document is not part of the form." } as const;
  const application = await ensureMyApplication(profile.userId, form.slug);
  if (!canCitizenEdit(application.status))
    return { error: "This application has been submitted and its documents can no longer be changed." } as const;
  return { form, document, application };
}

export async function uploadDocumentAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const target = await documentTarget(formData);
  if ("error" in target) return { error: target.error };

  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Choose a file to upload." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkUpload(bytes);
  if (!checked.ok) return { error: checked.error };
  const encrypted = formData.get("vaultCiphertext");
  const salt = String(formData.get("vaultSalt") ?? "");
  const iv = String(formData.get("vaultIv") ?? "");
  const rawKey = String(formData.get("vaultKey") ?? "");
  if (!(encrypted instanceof File) || encrypted.size !== bytes.length + 16 || !/^[A-Za-z0-9_-]{20,32}$/.test(salt) || !/^[A-Za-z0-9_-]{14,20}$/.test(iv) || !/^[A-Za-z0-9_-]{43}$/.test(rawKey))
    return { error: "The encrypted vault copy could not be prepared. Reload and try the upload again." };

  await storeDocument(target.application.id, target.document.key, {
    bytes,
    ...checked.data,
    fileName: cleanFileName(file.name),
  });
  await storeVaultDocument({
    userId: target.application.userId, formSlug: target.form.slug, documentKey: target.document.key,
    fileName: cleanFileName(file.name), contentType: checked.data.contentType, size: bytes.length, salt, iv, wrappedKey: wrapVaultKey(rawKey),
    bytes: new Uint8Array(await encrypted.arrayBuffer()),
  });
  await setSavedChecklistDocumentChecked(target.application.userId, target.form.slug, target.document.key, true);
  revalidatePath(`/forms/${target.form.slug}`);
  revalidatePath(`/checklist/${target.form.slug}`);
  revalidatePath("/dashboard");
  revalidatePath("/vault");
  return { savedAt: new Date().toISOString() };
}

export async function removeDocumentAction(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const target = await documentTarget(formData);
  if ("error" in target) return { error: target.error };
  await removeDocument(target.application.id, target.document.key);
  await setSavedChecklistDocumentChecked(
    target.application.userId,
    target.form.slug,
    target.document.key,
    await citizenHasDocument(target.application.userId, target.form.slug, target.document.key),
  );
  revalidatePath(`/forms/${target.form.slug}`);
  revalidatePath(`/checklist/${target.form.slug}`);
  revalidatePath("/dashboard");
  return { savedAt: new Date().toISOString() };
}
