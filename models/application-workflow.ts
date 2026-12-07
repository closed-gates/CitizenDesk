// MODEL: the review workflow for submitted applications. Import-free so `npm test` runs it directly.
//
//   DRAFT --submit--> SUBMITTED --accept--> APPROVED (an appointment is scheduled; the citizen can ask to move it)
//     ^                   |
//     +---- edit ---- REJECTED <--reject--+   (citizen reads why and what to do, fixes, submits again)

export type Status = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED";
export type AfterApproval = "OFFICE_VISIT" | "READY_BY_DATE";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export const canCitizenEdit = (status: Status) => status === "DRAFT" || status === "REJECTED";

// Today's date in Bangladesh as YYYY-MM-DD, so date rules do not shift with the server's time zone.
export const todayInDhaka = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(now);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
const text = (raw: Record<string, unknown>, key: string) =>
  typeof raw[key] === "string" ? (raw[key] as string).trim() : "";

export type Review =
  | { decision: "approve"; afterApproval: AfterApproval; readyBy: string | null; approvalNote: string | null }
  | { decision: "reject"; rejectionReason: string; nextSteps: string };

export function validateReview(raw: Record<string, unknown>, today: string): Result<Review> {
  const decision = text(raw, "decision");
  if (decision === "reject") {
    const rejectionReason = text(raw, "rejectionReason");
    const nextSteps = text(raw, "nextSteps");
    // The citizen acts on this message alone, so it has to say enough.
    if (rejectionReason.length < 20)
      return { ok: false, error: "Explain why the application is not approved (at least 20 characters)." };
    if (nextSteps.length < 20)
      return { ok: false, error: "Tell the citizen what to do next (at least 20 characters)." };
    if (rejectionReason.length > 2000 || nextSteps.length > 2000)
      return { ok: false, error: "Keep each message under 2,000 characters." };
    return { ok: true, data: { decision, rejectionReason, nextSteps } };
  }
  if (decision === "approve") {
    const afterApproval = text(raw, "afterApproval");
    const approvalNote = text(raw, "approvalNote") || null;
    if (approvalNote && approvalNote.length > 1000)
      return { ok: false, error: "Keep the note under 1,000 characters." };
    if (afterApproval === "OFFICE_VISIT")
      return { ok: true, data: { decision, afterApproval, readyBy: null, approvalNote } };
    if (afterApproval === "READY_BY_DATE") {
      const readyBy = text(raw, "readyBy");
      if (!DATE.test(readyBy) || daysBetween(today, readyBy) < 0)
        return { ok: false, error: "Give the estimated date the documents will be ready, today or later." };
      return { ok: true, data: { decision, afterApproval, readyBy, approvalNote } };
    }
    return { ok: false, error: "Choose whether the citizen needs to visit the office." };
  }
  return { ok: false, error: "Choose approve or reject." };
}

export const MAX_DAYS_AHEAD = 60;

// Offices are closed on Friday and Saturday. A visit is booked from tomorrow up to 60 days ahead.
export function validateVisitDate(value: string, today: string): Result<string> {
  if (!DATE.test(value)) return { ok: false, error: "Choose a date." };
  const ahead = daysBetween(today, value);
  if (ahead < 1) return { ok: false, error: "Choose a date from tomorrow onwards." };
  if (ahead > MAX_DAYS_AHEAD) return { ok: false, error: `Choose a date within the next ${MAX_DAYS_AHEAD} days.` };
  const weekday = new Date(`${value}T00:00:00Z`).getUTCDay();
  if (weekday === 5 || weekday === 6)
    return { ok: false, error: "Offices are closed on Friday and Saturday. Choose another day." };
  return { ok: true, data: value };
}

// The approved employee of the department with the fewest applications waiting; ties go to the
// first by id so the choice is stable. Null when the department has no approved employee yet.
export function pickAssignee(candidates: { userId: string; open: number }[]) {
  const sorted = [...candidates].sort((a, b) => a.open - b.open || a.userId.localeCompare(b.userId));
  return sorted[0]?.userId ?? null;
}
