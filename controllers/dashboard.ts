// CONTROLLER: decides what the dashboard shows for the person asking, and loads it.
// Each role gets only its own data (see "Access rules" in AGENTS.md):
//   citizen            their saved checklists and their applications
//   approved employee  how many applications wait for them; nothing about other departments
//   admin              platform counts, never another person's form answers
import { countApplicationsByStatus, listMyApplications, listQueue } from "@/models/application";
import { listForms } from "@/models/service-form";
import { getAdminOverview } from "@/models/profile";
import { canReviewApplications, canSaveProgress, isActiveAdmin } from "@/models/roles";
import { listSavedChecklists } from "@/models/service";
import { parseCompletedKeys } from "@/models/walkthrough";
import { findWalkthrough } from "@/models/walkthrough-definitions";
import { listSavedWalkthroughs } from "@/models/walkthrough-progress";
import { getSessionProfile } from "./session";

export async function loadDashboard() {
  const { user, profile } = await getSessionProfile();
  const citizen = profile !== null && canSaveProgress(profile);
  const admin = profile !== null && isActiveAdmin(profile);
  const titles = new Map((citizen ? await listForms(true) : []).map(f => [f.slug, f.title]));
  const walkthroughs = citizen ? await listSavedWalkthroughs(user.id) : [];
  return {
    name: user.name,
    profile, // null: the view shows the account-setup step
    admin: admin ? { ...(await getAdminOverview()), applications: await countApplicationsByStatus() } : null,
    savedChecklists: citizen ? await listSavedChecklists(user.id) : [],
    savedWalkthroughs: walkthroughs.flatMap(({ service, completedStepKeys, updatedAt }) => {
      const guide = findWalkthrough(service.slug);
      if (!guide) return [];
      const completed = parseCompletedKeys(completedStepKeys, guide.steps);
      return [
        {
          service,
          updatedAt,
          completedCount: completed.length,
          total: guide.steps.length,
        },
      ];
    }),
    applications: citizen
      ? (await listMyApplications(user.id)).map((a) => ({ ...a, title: titles.get(a.formSlug) ?? a.formSlug }))
      : [],
    toReview: profile && canReviewApplications(profile) ? (await listQueue(user.id, profile.department!)).length : null,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
