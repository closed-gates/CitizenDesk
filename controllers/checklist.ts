// CONTROLLER: page loaders for the document checklist (Module 1, member 3).
// The questions and documents come from the service's application form, so the checklist always
// matches what the form will ask the citizen to upload.
// What each role sees:
//   citizen            build a checklist and save it to the dashboard
//   approved employee  build it to preview, plus every document with its rule (no saving)
//   admin              as an approved employee, plus how many citizens saved it
//   pending employee   build it to preview only
import { notFound } from "next/navigation";
import { applicableDocuments, checklistQuestions } from "@/models/application-form";
import { describeCondition } from "@/models/checklist";
import { findForm } from "@/models/service-form";
import { canReviewServiceRules, canSaveProgress, isActiveAdmin } from "@/models/roles";
import { countSavedChecklists, findServiceBySlug, getSavedChecklist, listServices } from "@/models/service";
import { requireProfile } from "./session";
import { listCitizenDocumentKeys } from "@/models/vault";

export const toItems = (documents: { key: string; name: string; detail: string; required: boolean }[]) =>
  documents.map(({ key, name, detail, required }) => ({ id: key, name, detail, required }))
    .sort((a, b) => a.name.localeCompare(b.name));

export async function loadServiceList() {
  const profile = await requireProfile();
  const services = await listServices();
  return {
    viewer: { name: profile.name, role: profile.role },
    // Only services with an application form have a checklist.
    services,
  };
}

export async function loadChecklist(slug: string) {
  const profile = await requireProfile();
  const [service, form] = await Promise.all([findServiceBySlug(slug), findForm(slug)]);
  if (!service || !form) notFound();

  const questions = checklistQuestions(form);
  const canSave = canSaveProgress(profile);
  const saved = canSave ? await getSavedChecklist(profile.userId, service.id) : null;
  const uploadedKeys = canSave ? await listCitizenDocumentKeys(profile.userId, slug) : [];
  const savedAnswers = saved?.answers ?? null;
  const savedCheckedKeys = saved?.checkedKeys ?? [];
  return {
    viewer: { name: profile.name, role: profile.role },
    service: { slug: service.slug, name: service.name, summary: service.summary, sourceUrl: service.sourceUrl },
    documentsSource: form.documentsSource,
    questions,
    canSave,
    savedAnswers,
    savedCheckedKeys: [...new Set([...savedCheckedKeys, ...uploadedKeys])],
    // A saved checklist opens already built, so the citizen sees their list straight away.
    savedItems: savedAnswers ? toItems(applicableDocuments(form, savedAnswers)) : null,
    rules: canReviewServiceRules(profile)
      ? form.documents.map(({ key, name, detail, required, when }) => ({
          id: key,
          name,
          detail,
          required,
          appliesWhen: describeCondition(questions, when ?? {}),
        }))
      : null,
    savedCount: isActiveAdmin(profile) ? await countSavedChecklists(service.id) : null,
  };
}

export type ServiceListData = Awaited<ReturnType<typeof loadServiceList>>;
export type ChecklistData = Awaited<ReturnType<typeof loadChecklist>>;
