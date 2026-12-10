// VIEW: one submitted application as the reviewing employee (or an admin) sees it.
import Link from "next/link";
import type { ApplicationReviewData } from "@/controllers/applications";
import { AppHeader } from "./app-header";
import { ApplicationForm } from "./application-form";
import { ReviewForm } from "./review-form";
import { StatusBadge } from "./status-badge";

const formatDate = (date: Date | null) =>
  date ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(date) : "—";
const formatDay = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

export function ApplicationReviewView({
  uploads,
  viewer,
  form,
  application,
  citizen,
  reviewerName,
  canDecide,
  visit,
}: ApplicationReviewData) {
  return (
    <div className="page-shell">
      <div className="print:hidden">
        <AppHeader name={viewer.name} role={viewer.role} current="/applications" />
      </div>
      <main className="mx-auto max-w-[900px] px-4 pt-8 pb-16">
        <Link
          href="/applications"
          className="text-sm font-semibold text-primary underline underline-offset-4 print:hidden"
        >
          ← All applications
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl" data-no-translate>{citizen.name}</h1>
          <StatusBadge status={application.status} />
        </div>
        <p className="mt-2 text-lg text-muted">
          {form.title} · submitted {formatDate(application.submittedAt)}
        </p>
        <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-secondary">Account email</dt>
          <dd className="text-ink" data-no-translate>{citizen.email}</dd>
          <dt className="text-secondary">Account phone</dt>
          <dd className="text-ink" data-no-translate>{citizen.phone}</dd>
        </dl>

        {application.status === "REJECTED" && (
          <section className="mt-6 rounded-2xl border border-danger/20 bg-danger-surface p-5">
            <h2 className="font-semibold text-danger">
              Not approved{reviewerName && ` by ${reviewerName}`} on {formatDate(application.reviewedAt)}
            </h2>
            <h3 className="mt-3 text-sm font-semibold text-heading">Why</h3>
            <p className="mt-1 whitespace-pre-line" data-no-translate>{application.rejectionReason}</p>
            <h3 className="mt-3 text-sm font-semibold text-heading">What the citizen was told to do</h3>
            <p className="mt-1 whitespace-pre-line" data-no-translate>{application.nextSteps}</p>
          </section>
        )}
        {application.status === "APPROVED" && (
          <section className="mt-6 rounded-2xl border border-line-protect bg-protect p-5">
            <h2 className="font-semibold text-verified">
              Approved{reviewerName && ` by ${reviewerName}`} on {formatDate(application.reviewedAt)}
            </h2>
            <p className="mt-1 text-notice-ink">
              {application.afterApproval === "READY_BY_DATE" && application.readyBy
                ? `No visit needed. Documents ready by ${formatDay(application.readyBy)}.`
                : application.visitDate
                  ? `Office visit booked for ${formatDay(application.visitDate)}.`
                  : "Office visit needed. The citizen has not booked a date yet."}
            </p>
          </section>
        )}

        {visit && (
          <section className="panel mt-6 p-5">
            <h2 className="font-semibold">Original documents</h2>
            <p className="mt-1 text-sm text-secondary">
              {visit.office} · {visit.when}.{" "}
              {visit.reschedulePending ? "Pending reschedule" : visit.status === "SCHEDULED" ? "Scheduled" : visit.status === "CONFIRMED" ? "Confirmed" : "Declined"}.
              The citizen brings the original documents to this visit.
            </p>
            <Link href={`/appointments/${visit.id}`} className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">
              Manage this visit
            </Link>
          </section>
        )}

        <ApplicationForm form={form} editable={false} values={application.values} uploads={uploads} />

        {canDecide && <ReviewForm applicationId={application.id} />}
      </main>
    </div>
  );
}
