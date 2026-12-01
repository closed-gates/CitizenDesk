// CONTROLLER: the review side of applications.
//   approved employee  their department's queue (assigned to them, or to no one), and reviews them
//   admin              every submitted application, read-only, to monitor activity
//   anyone else        404: these pages hold citizens' personal data
import { notFound } from "next/navigation";
import {
  findApplicationById,
  listAllSubmitted,
  listQueue,
  listReviewedBy,
  profilesByUserId,
} from "@/models/application";
import { documentsWithLinks } from "@/models/application-document";
import type { FormDefinition } from "@/models/application-form";
import { listForms, findForm } from "@/models/service-form";
import { canReviewApplications, isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";



export async function loadApplicationList() {
  const profile = await requireProfile();
  if (!canReviewApplications(profile) && !isActiveAdmin(profile)) notFound();
  const titles = new Map((await listForms(true)).map(f => [f.slug, f.title]));
  const formTitle = (slug: string) => titles.get(slug) ?? slug;
  const viewer = { name: profile.name, role: profile.role, department: profile.department };

  if (canReviewApplications(profile)) {
    const [queue, reviewed] = await Promise.all([
      listQueue(profile.userId, profile.department!),
      listReviewedBy(profile.userId),
    ]);
    const people = await profilesByUserId([...queue, ...reviewed].map((a) => a.userId));
    const who = (userId: string) => people.get(userId)?.name ?? "Unknown citizen";
    return {
      viewer,
      mode: "employee" as const,
      queue: queue.map((a) => ({
        ...a,
        citizen: who(a.userId),
        form: formTitle(a.formSlug),
        mine: a.assignedTo === profile.userId,
      })),
      reviewed: reviewed.map((a) => ({ ...a, citizen: who(a.userId), form: formTitle(a.formSlug) })),
      all: [],
    };
  }
  if (isActiveAdmin(profile)) {
    const all = await listAllSubmitted();
    const people = await profilesByUserId(all.flatMap((a) => (a.assignedTo ? [a.userId, a.assignedTo] : [a.userId])));
    return {
      viewer,
      mode: "admin" as const,
      queue: [],
      reviewed: [],
      all: all.map((a) => ({
        ...a,
        citizen: people.get(a.userId)?.name ?? "Unknown citizen",
        assignee: a.assignedTo ? (people.get(a.assignedTo)?.name ?? "Unknown employee") : null,
        form: formTitle(a.formSlug),
      })),
    };
  }
  notFound();
}

export async function loadApplicationReview(id: string) {
  const profile = await requireProfile();
  const application = await findApplicationById(id);
  const reviewer = canReviewApplications(profile) && application?.department === profile.department;
  if (!application || application.status === "DRAFT" || !(reviewer || isActiveAdmin(profile))) notFound();

  const form = (application.submittedForm as FormDefinition | null) ?? await findForm(application.formSlug, true);
  if (!form) notFound();
  const people = await profilesByUserId([
    application.userId,
    ...(application.reviewedBy ? [application.reviewedBy] : []),
  ]);
  const citizen = people.get(application.userId);
  return {
    viewer: { name: profile.name, role: profile.role },
    form,
    application,
    // Only reached after the reviewer or admin check above.
    uploads: await documentsWithLinks(application.id),
    citizen: { name: citizen?.name ?? "Unknown citizen", email: citizen?.email ?? "—", phone: citizen?.phone ?? "—" },
    reviewerName: application.reviewedBy ? (people.get(application.reviewedBy)?.name ?? null) : null,
    canDecide:
      reviewer &&
      application.status === "SUBMITTED" &&
      (application.assignedTo === profile.userId || application.assignedTo === null),
  };
}

export type ApplicationListData = Awaited<ReturnType<typeof loadApplicationList>>;
export type ApplicationReviewData = Awaited<ReturnType<typeof loadApplicationReview>>;
