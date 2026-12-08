// CONTROLLER: decides what the dashboard shows for the person asking, and loads it.
// Each role gets only its own data (see "Access rules" in AGENTS.md):
//   citizen            their saved checklists and their applications
//   approved employee  how many applications wait for them; nothing about other departments
//   admin              platform counts, never another person's form answers
import { listMyAppointments, listProfileOfficeVisits } from "@/models/appointment";
import { countApplicationsByStatus, listMyApplications, listQueue } from "@/models/application";
import { countOfficeComplaints, listMyComplaints } from "@/models/complaint";
import { listForms } from "@/models/service-form";
import { getAdminOverview } from "@/models/profile";
import { listDepartmentUsage, listDepartments } from "@/models/department-record";
import { appointmentManageScope, canReviewApplications, canSaveProgress, isActiveAdmin } from "@/models/roles";
import { listSavedChecklists } from "@/models/service";
import { parseCompletedKeys } from "@/models/walkthrough";
import { listSavedWalkthroughs } from "@/models/walkthrough-progress";
import { getWalkthroughSteps } from "@/models/walkthrough-record";
import { getSessionProfile } from "./session";

export async function loadDashboard() {
  const { user, profile } = await getSessionProfile();
  const citizen = profile !== null && canSaveProgress(profile);
  const admin = profile !== null && isActiveAdmin(profile);
  const myVisits = citizen ? await listMyAppointments(user.id) : [];
  const manageScope = profile ? appointmentManageScope(profile) : undefined;
  const officeVisits = manageScope === undefined ? [] : await listProfileOfficeVisits(manageScope);
  const departmentUsage = admin ? await listDepartmentUsage() : [];
  const titles = new Map((citizen ? await listForms(true) : []).map(f => [f.slug, f.title]));
  const walkthroughs = citizen ? await listSavedWalkthroughs(user.id) : [];
  const guideSteps = await getWalkthroughSteps(walkthroughs.map(({ service }) => service.slug));
  return {
    name: user.name,
    profile, // null: the view shows the account-setup step
    admin: admin ? { ...(await getAdminOverview()), departmentUsage, departments: departmentUsage.map(row => row.name), applications: await countApplicationsByStatus() } : null,
    departments: !profile ? await listDepartments() : [],
    savedChecklists: citizen ? await listSavedChecklists(user.id) : [],
    savedWalkthroughs: walkthroughs.flatMap(({ service, completedStepKeys, updatedAt }) => {
      const steps = guideSteps.get(service.slug);
      if (!steps) return [];
      const completed = parseCompletedKeys(completedStepKeys, steps);
      return [
        {
          service,
          updatedAt,
          completedCount: completed.length,
          total: steps.length,
        },
      ];
    }),
    applications: citizen
      ? (await listMyApplications(user.id)).map((a) => ({ ...a, title: titles.get(a.formSlug) ?? a.formSlug }))
      : [],
    pendingReschedules: myVisits.filter((visit) => visit.reschedulePending).map((visit) => ({
      id: visit.id,
      service: visit.service,
      office: visit.office,
      when: visit.when,
    })),
    documentVisits: myVisits
      .filter((visit) => visit.upcoming && visit.status !== "DECLINED")
      .map((visit) => ({
        id: visit.id,
        service: visit.service,
        office: visit.office,
        when: visit.when,
        status: visit.status,
        reschedulePending: visit.reschedulePending,
      })),
    officeVisits,
    toReview: profile && canReviewApplications(profile) ? (await listQueue(user.id, profile.department!)).length : null,
    complaintsWaiting:
      profile && canReviewApplications(profile) ? await countOfficeComplaints(profile.department!) : null,
    myOpenComplaints: citizen
      ? (await listMyComplaints(user.id)).filter((row) => !["RESOLVED", "REJECTED", "WITHDRAWN"].includes(row.status)).length
      : null,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
