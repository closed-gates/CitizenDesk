// CONTROLLER: decides what the dashboard shows for the person asking, and loads it.
// Each role gets only its own data (see "Access rules" in AGENTS.md):
//   citizen            their saved checklists and their applications
//   approved employee  how many applications wait for them; nothing about other departments
//   admin              platform counts, never another person's form answers
import { countApplicationsByStatus, listMyApplications, listQueue } from "@/models/application";
import { findForm } from "@/models/form-definitions";
import { getAdminOverview } from "@/models/profile";
import { canReviewApplications, canSaveProgress, isActiveAdmin } from "@/models/roles";
import { listSavedChecklists } from "@/models/service";
import { getSessionProfile } from "./session";

export async function loadDashboard() {
  const { user, profile } = await getSessionProfile();
  const citizen = profile !== null && canSaveProgress(profile);
  const admin = profile !== null && isActiveAdmin(profile);
  return {
    name: user.name,
    profile, // null: the view shows the account-setup step
    admin: admin ? { ...(await getAdminOverview()), applications: await countApplicationsByStatus() } : null,
    savedChecklists: citizen ? await listSavedChecklists(user.id) : [],
    applications: citizen
      ? (await listMyApplications(user.id)).map((a) => ({ ...a, title: findForm(a.formSlug)?.title ?? a.formSlug }))
      : [],
    toReview: profile && canReviewApplications(profile) ? (await listQueue(user.id, profile.department!)).length : null,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
