// CONTROLLER: page loaders for the document checklist (Module 1, member 3).
// What each role sees:
//   citizen            build a checklist and save it to the dashboard
//   approved employee  build it to preview, plus every requirement with its rule (no saving)
//   admin              as an approved employee, plus how many citizens saved it
//   pending employee   build it to preview only
import { notFound } from "next/navigation";
import { buildChecklist, describeCondition } from "@/models/checklist";
import { findForm } from "@/models/form-definitions";
import { canReviewServiceRules, canSaveProgress, isActiveAdmin } from "@/models/roles";
import { countSavedChecklists, findServiceBySlug, getSavedAnswers, listServices } from "@/models/service";
import { requireProfile } from "./session";

export async function loadServiceList() {
  const profile = await requireProfile();
  return { viewer: { name: profile.name, role: profile.role }, services: await listServices() };
}

export async function loadChecklist(slug: string) {
  const profile = await requireProfile();
  const service = await findServiceBySlug(slug);
  if (!service) notFound();

  const canSave = canSaveProgress(profile);
  const savedAnswers = canSave ? await getSavedAnswers(profile.userId, service.id) : null;
  const { requirements, ...rest } = service;
  return {
    viewer: { name: profile.name, role: profile.role },
    service: rest,
    hasForm: findForm(slug) !== null,
    canSave,
    savedAnswers,
    // A saved checklist opens already built, so the citizen sees their list straight away.
    savedItems: savedAnswers
      ? buildChecklist(requirements, savedAnswers).map(({ id, name, detail }) => ({ id, name, detail }))
      : null,
    rules: canReviewServiceRules(profile)
      ? requirements.map(({ id, name, detail, when }) => ({
          id,
          name,
          detail,
          appliesWhen: describeCondition(service.questions, when),
        }))
      : null,
    savedCount: isActiveAdmin(profile) ? await countSavedChecklists(service.id) : null,
  };
}

export type ServiceListData = Awaited<ReturnType<typeof loadServiceList>>;
export type ChecklistData = Awaited<ReturnType<typeof loadChecklist>>;
