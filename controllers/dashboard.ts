// CONTROLLER: decides what the dashboard shows for the person asking, and loads it.
// Each role gets only its own data (see "Access rules" in AGENTS.md):
//   citizen            their saved checklists, applications, visits and complaints
//   approved employee  queue counts and office visits for their department
//   admin              platform counts, never another person's form answers
import { listMyAppointments, listProfileOfficeVisits } from "@/models/appointment";
import { countApplicationsByStatus, listMyApplications, listQueue } from "@/models/application";
import { countOfficeComplaints, listMyComplaints } from "@/models/complaint";
import {
  applicationCardSummary,
  calendarParts,
  greetingForHour,
  hourInDhaka,
  initialsFromName,
  renewalOverview,
} from "@/models/dashboard-summary";
import { todayInDhaka } from "@/models/application-workflow";
import { listTrackedDocuments } from "@/models/tracked-document";
import { listForms } from "@/models/service-form";
import { getAdminOverview } from "@/models/profile";
import { listDepartmentUsage, listDepartments } from "@/models/department-record";
import { appointmentManageScope, canReviewApplications, canSaveProgress, isActiveAdmin } from "@/models/roles";
import { listSavedChecklists } from "@/models/service";
import { parseCompletedKeys } from "@/models/walkthrough";
import { listSavedWalkthroughs } from "@/models/walkthrough-progress";
import { getWalkthroughSteps } from "@/models/walkthrough-record";
import { getSessionProfile } from "./session";
import { readQueue } from "@/models/office-queue";

const formatShortDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date);

const relativeUpdated = (date: Date) => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(date);
  if (day === today) return "Updated today";
  return `Updated ${formatShortDate(date)}`;
};

export async function loadDashboard() {
  const { user, profile } = await getSessionProfile();
  const citizen = profile !== null && canSaveProgress(profile);
  const admin = profile !== null && isActiveAdmin(profile);
  const myVisits = citizen ? await listMyAppointments(user.id) : [];
  const manageScope = profile ? appointmentManageScope(profile) : undefined;
  const officeVisits = manageScope === undefined ? [] : await listProfileOfficeVisits(manageScope);
  const departmentUsage = admin ? await listDepartmentUsage() : [];
  const titles = new Map((citizen ? await listForms(true) : []).map((f) => [f.slug, f.title]));
  const walkthroughs = citizen ? await listSavedWalkthroughs(user.id) : [];
  const guideSteps = await getWalkthroughSteps(walkthroughs.map(({ service }) => service.slug));
  const rawApplications = citizen ? await listMyApplications(user.id) : [];
  const applications = rawApplications.map((a) => {
    const card = applicationCardSummary({
      status: a.status,
      afterApproval: a.afterApproval,
      visitDate: a.visitDate,
      readyBy: a.readyBy,
    });
    const title = titles.get(a.formSlug) ?? a.formSlug;
    const meta =
      a.status === "DRAFT"
        ? `Draft application · Saved ${formatShortDate(a.updatedAt)}`
        : a.status === "REJECTED"
          ? `Needs changes · ${relativeUpdated(a.updatedAt)}`
          : relativeUpdated(a.updatedAt);
    return {
      id: a.id,
      formSlug: a.formSlug,
      title,
      status: a.status,
      updatedAt: a.updatedAt,
      meta,
      ...card,
    };
  });
  const pendingReschedules = myVisits
    .filter((visit) => visit.reschedulePending)
    .map((visit) => ({
      id: visit.id,
      service: visit.service,
      office: visit.office,
      when: visit.when,
    }));
  const documentVisits = myVisits
    .filter((visit) => visit.upcoming && visit.status !== "DECLINED")
    .map((visit) => {
      const parts = calendarParts(visit.date);
      return {
        id: visit.id,
        service: visit.service,
        office: visit.office,
        when: visit.when,
        date: visit.date,
        status: visit.status,
        reschedulePending: visit.reschedulePending,
        month: parts.month,
        day: parts.day,
      };
    });
  const nextAppointment = documentVisits.find((visit) => !visit.reschedulePending) ?? null;
  const actionNeeded = applications.filter((a) => a.tone === "action").length;
  const activeApplications = applications.filter((a) => a.active).length;
  const openComplaints = citizen
    ? (await listMyComplaints(user.id)).filter((row) => !["RESOLVED", "REJECTED", "WITHDRAWN"].includes(row.status))
        .length
    : null;
  const [savedChecklists, trackedDocuments] = citizen
    ? await Promise.all([listSavedChecklists(user.id), listTrackedDocuments(user.id)])
    : [[], []];
  const renewals = renewalOverview(trackedDocuments, todayInDhaka());

  return {
    name: user.name,
    queue: citizen && profile?.status === "ACTIVE" ? await readQueue(profile) : null,
    greeting: greetingForHour(hourInDhaka()),
    initials: initialsFromName(user.name),
    profile, // null: the view shows the account-setup step
    admin: admin
      ? {
          ...(await getAdminOverview()),
          departmentUsage,
          departments: departmentUsage.map((row) => row.name),
          applications: await countApplicationsByStatus(),
        }
      : null,
    departments: !profile ? await listDepartments() : [],
    savedChecklists,
    renewals,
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
    applications,
    stats: citizen
      ? {
          activeApplications,
          actionNeeded,
          upcomingAppointments: documentVisits.filter((visit) => !visit.reschedulePending).length,
          savedChecklists: savedChecklists.length,
        }
      : null,
    pendingReschedules,
    documentVisits,
    nextAppointment,
    officeVisits,
    toReview: profile && canReviewApplications(profile) ? (await listQueue(user.id, profile.department!)).length : null,
    complaintsWaiting:
      profile && canReviewApplications(profile) ? await countOfficeComplaints(profile.department!) : null,
    myOpenComplaints: openComplaints,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
