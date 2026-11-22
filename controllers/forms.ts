// CONTROLLER: page loaders for application forms, citizen side. Citizens fill in, save, submit,
// read the review and book a visit; other roles can open a form to see what it asks.
import { notFound } from "next/navigation";
import { findMyApplication, listMyApplications } from "@/models/application";
import { documentsWithLinks } from "@/models/application-document";
import { canCitizenEdit } from "@/models/application-workflow";
import { FORMS, findForm } from "@/models/form-definitions";
import { canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadFormList() {
  const profile = await requireProfile();
  const applications = canSaveProgress(profile) ? await listMyApplications(profile.userId) : [];
  return {
    viewer: { name: profile.name, role: profile.role },
    forms: FORMS.map(({ slug, title, summary, source }) => {
      const application = applications.find((a) => a.formSlug === slug);
      return { slug, title, summary, official: source.official, status: application?.status ?? null };
    }),
  };
}

export async function loadForm(slug: string) {
  const profile = await requireProfile();
  const form = findForm(slug);
  if (!form) notFound();

  const isCitizen = canSaveProgress(profile);
  const application = isCitizen ? await findMyApplication(profile.userId, slug) : null;
  return {
    viewer: { name: profile.name, role: profile.role },
    form,
    isCitizen,
    editable: isCitizen && (!application || canCitizenEdit(application.status)),
    // Signed links to the citizen's own uploads; nobody else's application is ever loaded here.
    uploads: application ? await documentsWithLinks(application.id) : [],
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
      approvalNote: application.approvalNote,
    },
  };
}

export type FormListData = Awaited<ReturnType<typeof loadFormList>>;
export type FormPageData = Awaited<ReturnType<typeof loadForm>>;
