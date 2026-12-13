// VIEW: one application form page, citizen side: where the form comes from, where the
// application stands, then the form itself.
import Link from "next/link";
import type { FormPageData } from "@/controllers/forms";
import { AppHeader } from "./app-header";
import { ApplicationForm } from "./application-form";
import { StatusBadge } from "./status-badge";
import { VisitBooking } from "./visit-booking";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(date);
// @db.Date columns arrive as midnight UTC: read them in UTC so the day never shifts.
const formatDay = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

function DocumentVisitNote({
  visit,
  applicationId,
}: {
  visit: NonNullable<FormPageData["application"]>["documentVisit"];
  applicationId: string;
}) {
  if (visit && visit.status !== "DECLINED") {
    return (
      <p className="mt-3 text-sm text-notice-ink">
        Bring the original documents to {visit.office} on {visit.when}. The office confirms this time.{" "}
        <Link href={`/appointments/${visit.id}`} className="font-semibold text-primary underline underline-offset-4">
          {visit.reschedulePending ? "Pending reschedule" : "View this visit"}
        </Link>
      </p>
    );
  }
  return (
    <p className="mt-3 text-sm text-notice-ink">
      {visit?.status === "DECLINED"
        ? "The office declined the time for bringing the original documents."
        : "No open time could be reserved for bringing the original documents."}{" "}
      <Link href={visit ? `/appointments/${visit.id}` : `/appointments/book/${applicationId}`} className="font-semibold text-primary underline underline-offset-4">
        {visit ? "Request another time" : "Choose a time"}
      </Link>
    </p>
  );
}

export function ApplicationFormView({ viewer, form, formGuide, isCitizen, editable, published, application, uploads, vaultDocuments }: FormPageData) {
  return (
    <div className="page-shell">
      <div className="print:hidden">
        <AppHeader name={viewer.name} role={viewer.role} current="/forms" />
      </div>
      <main className="mx-auto max-w-[900px] px-4 pt-8 pb-16">
        <Link href="/forms" className="text-sm font-semibold text-primary underline underline-offset-4 print:hidden">
          ← All forms
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{form.title}</h1>
          {application && <StatusBadge status={application.status} />}
        </div>
        <p className="mt-2 max-w-[65ch] text-lg text-muted">{form.summary}</p>
        <p className="mt-3 text-sm text-secondary">
          Form source:{" "}
          <a
            href={form.source.url}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline underline-offset-4"
          >
            {form.source.label}
          </a>
          , checked {formatDate(new Date(form.source.checkedOn))}. Responsible department: {form.department}.
        </p>

        <div className="mt-4 flex flex-wrap gap-3 print:hidden">
          {published ? <Link className="btn btn-secondary" href={`/checklist/${form.slug}`}>View document checklist</Link> : <p className="text-notice-ink">This service has been withdrawn. Your application is available here for reference.</p>}
          {formGuide && (
            <Link className="btn btn-secondary" href={`/form-guides/${formGuide.slug}`}>
              Read form guide
            </Link>
          )}
          <Link className="btn btn-secondary" href={`/help?service=${form.slug}`}>
            Need help? View FAQs
          </Link>
        </div>
        {!isCitizen && (
          <p className="mt-4 rounded-xl bg-notice px-4 py-3 text-sm text-notice-ink">
            You are viewing this form as a citizen would see it. Only citizen accounts can fill it in.
          </p>
        )}

        {application?.status === "SUBMITTED" && application.submittedAt && (
          <section className="mt-6 rounded-2xl border border-line-protect bg-protect p-5">
            <h2 className="font-semibold">Submitted on {formatDate(application.submittedAt)}</h2>
            <p className="mt-1 text-sm text-notice-ink">
              An employee of the {form.department} is checking your answers. You cannot change them while they review
              it. Its status shows here and on your dashboard.
            </p>
            <DocumentVisitNote visit={application.documentVisit} applicationId={application.id} />
          </section>
        )}

        {application?.status === "REJECTED" && (
          <section role="alert" className="mt-6 rounded-2xl border border-danger/20 bg-danger-surface p-5">
            <h2 className="font-semibold text-danger">Your application was not approved</h2>
            <h3 className="mt-3 text-sm font-semibold text-heading">Why</h3>
            <p className="mt-1 whitespace-pre-line text-ink">{application.rejectionReason}</p>
            <h3 className="mt-3 text-sm font-semibold text-heading">What to do next</h3>
            <p className="mt-1 whitespace-pre-line text-ink">{application.nextSteps}</p>
            <p className="mt-3 text-sm text-secondary">Correct the form below and submit it again.</p>
          </section>
        )}

        {application?.status === "APPROVED" && (
          <section className="timeline-card mt-6 rounded-2xl p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-white">Your application is approved</h2>
            {application.approvalNote && (
              <p className="mt-1 whitespace-pre-line text-timeline-detail">{application.approvalNote}</p>
            )}
            {application.afterApproval === "READY_BY_DATE" && application.readyBy && (
              <p className="mt-3 text-white">
                No office visit is needed. Your documents should be ready by{" "}
                <span className="font-semibold">{formatDay(application.readyBy)}</span>.
              </p>
            )}
            {application.afterApproval === "OFFICE_VISIT" && (
              <VisitBooking
                applicationId={application.id}
                appointmentId={application.appointmentId}
                booked={application.visitDate ? formatDay(application.visitDate) : null}
              />
            )}
            {application.afterApproval === "READY_BY_DATE" && application.documentVisit && application.documentVisit.status !== "DECLINED" && (
              <p className="mt-3 text-white">
                Bring the original documents to {application.documentVisit.office} on {application.documentVisit.when}.{" "}
                <Link href={`/appointments/${application.documentVisit.id}`} className="font-semibold underline underline-offset-4">
                  View this visit
                </Link>
              </p>
            )}
          </section>
        )}

        {form.agencyLookup ? <section className="panel mt-6 space-y-3 p-5">
          <h2 className="text-lg font-semibold">Have these details ready</h2>
          <ul className="list-disc pl-5">{form.sections.flatMap(s => s.fields).map(f => <li key={f.key}>{f.label}</li>)}</ul>
          <a className="btn btn-primary" href={form.source.url}>Open official lookup</a>
        </section> : <ApplicationForm
          form={form}
          editable={editable}
          values={application?.values ?? {}}
          uploads={uploads}
          vaultDocuments={vaultDocuments}
          resubmit={application?.status === "REJECTED"}
          status={application?.status ?? null}
        />}
      </main>
    </div>
  );
}
