// MODEL: applications (filled forms) and their review. Personal data: every query is scoped to
// the citizen who owns it, or to the reviewing department.
import { prisma } from "@/lib/db";
import type { ApplicationStatus } from "@/lib/generated/prisma/client";
import type { DraftValues, FormDefinition } from "./application-form";
import { canCitizenEdit, pickAssignee, type Review } from "./application-workflow";

const EDITABLE: ApplicationStatus[] = ["DRAFT", "REJECTED"];
const asDate = (day: string) => new Date(`${day}T00:00:00Z`); // @db.Date columns

export async function findMyApplication(userId: string, formSlug: string) {
  const application = await prisma.application.findUnique({ where: { userId_formSlug: { userId, formSlug } } });
  return application && { ...application, values: application.values as DraftValues };
}

export const listMyApplications = (userId: string) =>
  prisma.application.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      formSlug: true,
      status: true,
      updatedAt: true,
      afterApproval: true,
      visitDate: true,
      readyBy: true,
    },
  });

// Saves the citizen's answers. Returns false when the application is locked (submitted or approved).
export async function saveMyValues(userId: string, formSlug: string, values: DraftValues) {
  const existing = await prisma.application.findUnique({ where: { userId_formSlug: { userId, formSlug } } });
  if (existing && !canCitizenEdit(existing.status)) return false;
  await prisma.application.upsert({
    where: { userId_formSlug: { userId, formSlug } },
    update: { values },
    create: { userId, formSlug, values },
  });
  return true;
}

// Submits for review and assigns the least busy approved employee of the department. The
// previous review, if any, is cleared. Returns false when the application is not editable.
export async function submitApplication(userId: string, form: FormDefinition) {
  const { slug: formSlug, department } = form;
  const [employees, open] = await Promise.all([
    prisma.profile.findMany({
      where: { role: "GOV_EMPLOYEE", status: "ACTIVE", department },
      select: { userId: true },
    }),
    prisma.application.groupBy({ by: ["assignedTo"], where: { department, status: "SUBMITTED" }, _count: true }),
  ]);
  const assignedTo = pickAssignee(
    employees.map(({ userId: id }) => ({ userId: id, open: open.find((row) => row.assignedTo === id)?._count ?? 0 })),
  );
  // shortcut: two submissions at the same instant can both pick the same employee; fine at this
  // load, move the pick into a transaction with a lock if queues grow.
  const { count } = await prisma.application.updateMany({
    where: { userId, formSlug, status: { in: EDITABLE } },
    data: {
      status: "SUBMITTED",
      submittedForm: form,
      department,
      assignedTo,
      submittedAt: new Date(),
      reviewedBy: null,
      reviewedAt: null,
      rejectionReason: null,
      nextSteps: null,
      afterApproval: null,
      readyBy: null,
      visitDate: null,
      approvalNote: null,
    },
  });
  return count === 1;
}

// The employee's queue: waiting applications assigned to them, plus any of their department
// that no one was available to take.
export const listQueue = (employeeId: string, department: string) =>
  prisma.application.findMany({
    where: { department, status: "SUBMITTED", OR: [{ assignedTo: employeeId }, { assignedTo: null }] },
    orderBy: { submittedAt: "asc" },
    select: { id: true, formSlug: true, userId: true, submittedAt: true, assignedTo: true },
  });

export const listReviewedBy = (employeeId: string) =>
  prisma.application.findMany({
    where: { reviewedBy: employeeId },
    orderBy: { reviewedAt: "desc" },
    take: 10,
    select: { id: true, formSlug: true, userId: true, status: true, reviewedAt: true },
  });

// Admin activity view: every application that has left the citizen's hands.
export const listAllSubmitted = () =>
  prisma.application.findMany({
    where: { status: { not: "DRAFT" } },
    orderBy: { submittedAt: "desc" },
    take: 50,
    select: {
      id: true,
      formSlug: true,
      userId: true,
      status: true,
      department: true,
      assignedTo: true,
      submittedAt: true,
    },
  });

export async function findApplicationById(id: string) {
  const application = await prisma.application.findUnique({ where: { id } });
  return application && { ...application, values: application.values as DraftValues };
}

// Records the decision. Only applies while the application is waiting and the reviewer may take
// it; returns false otherwise (for example, a colleague reviewed it first).
export async function recordReview(id: string, reviewerId: string, department: string, review: Review) {
  const decision =
    review.decision === "reject"
      ? { status: "REJECTED" as const, rejectionReason: review.rejectionReason, nextSteps: review.nextSteps }
      : {
          status: "APPROVED" as const,
          afterApproval: review.afterApproval,
          readyBy: review.readyBy ? asDate(review.readyBy) : null,
          approvalNote: review.approvalNote,
        };
  const { count } = await prisma.application.updateMany({
    where: { id, department, status: "SUBMITTED", OR: [{ assignedTo: reviewerId }, { assignedTo: null }] },
    data: { ...decision, assignedTo: reviewerId, reviewedBy: reviewerId, reviewedAt: new Date() },
  });
  return count === 1;
}

// Books or moves the citizen's office visit after an approval that asks for one.
export async function bookVisit(id: string, userId: string, day: string) {
  const { count } = await prisma.application.updateMany({
    where: { id, userId, status: "APPROVED", afterApproval: "OFFICE_VISIT" },
    data: { visitDate: asDate(day) },
  });
  return count === 1;
}

export const countWaiting = (department: string) =>
  prisma.application.count({ where: { department, status: "SUBMITTED" } });

// Names and contact details of the people on a list of applications, keyed by user id.
export async function profilesByUserId(userIds: string[]) {
  const profiles = await prisma.profile.findMany({
    where: { userId: { in: [...new Set(userIds)] } },
    select: { userId: true, name: true, email: true, phone: true },
  });
  return new Map(profiles.map((profile) => [profile.userId, profile]));
}

// Admin dashboard: how many applications are in each status. Counts only, no personal data.
export async function countApplicationsByStatus() {
  const rows = await prisma.application.groupBy({ by: ["status"], _count: true });
  const count = (status: ApplicationStatus) => rows.find((row) => row.status === status)?._count ?? 0;
  return { waiting: count("SUBMITTED"), approved: count("APPROVED"), rejected: count("REJECTED") };
}

// The citizen's application for a form, created as an empty draft if it does not exist yet (the
// first upload can come before the first save).
export async function ensureMyApplication(userId: string, formSlug: string) {
  return prisma.application.upsert({
    where: { userId_formSlug: { userId, formSlug } },
    update: {},
    create: { userId, formSlug, values: {} },
  });
}
