// CONTROLLER: page loaders for application forms, citizen side. Citizens fill in, save, submit,
// read the review and book a visit; other roles can open a form to see what it asks.
import { notFound } from "next/navigation";
import { findAppointmentForApplication } from "@/models/appointment";
import { findMyApplication, listMyApplications } from "@/models/application";
import { documentsWithLinks } from "@/models/application-document";
import { canCitizenEdit } from "@/models/application-workflow";
import { withFeeChoices, type FormDefinition } from "@/models/application-form";
import { listForms, findForm } from "@/models/service-form";
import { getPublishedFormGuideForService } from "@/models/form-guide";
import { feeChoicesFor } from "@/models/walkthrough-record";
import { listVaultDocuments } from "@/models/vault";
import { catalogScope, canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadFormList() {
  const profile = await requireProfile();
  const applications = canSaveProgress(profile) ? await listMyApplications(profile.userId) : [];
  return {
    viewer: { name: profile.name, role: profile.role },
    canManage: catalogScope(profile) !== undefined,
    forms: (await listForms()).map(({ slug, title, summary, source }) => {
      const application = applications.find((a) => a.formSlug === slug);
      return { slug, title, summary, official: source.official, status: application?.status ?? null };
    }),
  };
}

// The published form plus the fee choices saved on its walkthrough.
export async function loadPublishedForm(slug: string) {
  const form = await findForm(slug);
  if (!form) return null;
  return withFeeChoices(form, await feeChoicesFor(slug));
}

export async function loadForm(slug: string) {
  const profile = await requireProfile();
  const currentForm = await loadPublishedForm(slug);

  const isCitizen = canSaveProgress(profile);
  const application = isCitizen ? await findMyApplication(profile.userId, slug) : null;
  const snapshot = application?.submittedForm as FormDefinition | null;
  let form = currentForm;
  if (application && !canCitizenEdit(application.status) && snapshot) form = snapshot;
  if (!form && application) form = snapshot ?? await findForm(slug, true);
  if (!form) notFound();
  const [documentVisit, formGuide] = await Promise.all([
    application ? findAppointmentForApplication(application.id) : Promise.resolve(null),
    getPublishedFormGuideForService(slug),
  ]);
  return {
    viewer: { name: profile.name, role: profile.role },
    form,
    formGuide,
    isCitizen,
    published: !!currentForm,
    editable: !!currentForm && isCitizen && (!application || canCitizenEdit(application.status)),
    // Signed links to the citizen's own uploads; nobody else's application is ever loaded here.
    uploads: application ? await documentsWithLinks(application.id) : [],
    vaultDocuments: isCitizen ? await listVaultDocuments(profile.userId) : [],
    application: application && {
      id: application.id,
      status: application.status,
      values: application.values,
      updatedAt: application.updatedAt,
      submittedAt: application.submittedAt,
      rejectionReason: application.rejectionReason,
      nextSteps: application.nextSteps,
      afterApproval: application.afterApproval,
      readyBy: application.readyBy,
      visitDate: application.visitDate,
      appointmentId: documentVisit?.id ?? null,
      documentVisit,
      approvalNote: application.approvalNote,
    },
  };
}

export type FormListData = Awaited<ReturnType<typeof loadFormList>>;
export type FormPageData = Awaited<ReturnType<typeof loadForm>>;
