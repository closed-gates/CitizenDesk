// VIEW: the dashboard for every role. Renders what the controller hands it; no queries here.
import { changeEmployeeDepartmentAction, completeAccount, createDepartmentAction, deleteDepartmentAction, reviewEmployee } from "@/controllers/account";
import { deleteSavedChecklistAction } from "@/controllers/checklist-actions";
import type { DashboardData } from "@/controllers/dashboard";
import type { Profile } from "@/models/profile";
import { AccountTypeFields, PhoneField } from "./account-fields";
import { AuthForm } from "./auth-form";
import Link from "next/link";
import { AppHeader, ROLE_LABEL } from "./app-header";
import { StatusBadge } from "./status-badge";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date);

export function DashboardView({
  name,
  profile,
  admin,
  savedChecklists,
  savedWalkthroughs,
  applications,
  pendingReschedules,
  documentVisits,
  officeVisits,
  toReview,
  complaintsWaiting,
  myOpenComplaints,
  departments,
}: DashboardData) {
  const firstName = name.split(" ")[0];

  return (
    <div className="page-shell">
      <AppHeader name={name} role={profile?.role} current="/dashboard" />

      <main className="page-main">
        {!profile ? (
            <AccountSetup departments={departments} />
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Hello, {firstName}.</h1>
            {admin ? (
              <AdminDashboard overview={admin} officeVisits={officeVisits} />
            ) : profile.role === "GOV_EMPLOYEE" ? (
              <EmployeeDashboard profile={profile} toReview={toReview} officeVisits={officeVisits} complaintsWaiting={complaintsWaiting} />
            ) : (
              <CitizenDashboard
                profile={profile}
                savedChecklists={savedChecklists}
                savedWalkthroughs={savedWalkthroughs}
                applications={applications}
                pendingReschedules={pendingReschedules}
                documentVisits={documentVisits}
                myOpenComplaints={myOpenComplaints}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

/* ---------- account setup (signed in, no account type chosen yet) ---------- */

function AccountSetup({ departments }: { departments: string[] }) {
  return (
    <div className="panel mx-auto max-w-[480px] p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">Finish setting up your account</h1>
      <p className="mt-2 text-secondary">Tell us how you will use CitizenDesk. You only do this once.</p>
      <AuthForm action={completeAccount} submitLabel="Continue" pendingLabel="Saving…" google={false}>
        <div className="signup-fields space-y-4">
          <AccountTypeFields departments={departments} />
          <PhoneField />
        </div>
      </AuthForm>
    </div>
  );
}

/* ---------- shared pieces ---------- */

function Panel({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`panel p-5 ${className}`}>
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-sm text-secondary">{children}</p>;
}

function AccountPanel({ profile, className }: { profile: Profile; className?: string }) {
  const rows = [
    ["Name", profile.name],
    ["Email", profile.email],
    ["Phone", profile.phone ?? "—"],
    ...(profile.department ? [["Department", profile.department]] : []),
    ["Account type", ROLE_LABEL[profile.role]],
    ["Member since", formatDate(profile.createdAt)],
  ];
  return (
    <Panel title="Your account" className={className}>
      <Link href="/account" className="mt-2 inline-block text-sm font-semibold text-primary underline underline-offset-4">Edit account details</Link>
      <dl className="mt-2">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-4 border-b border-line-item py-2.5 text-sm last:border-0"
          >
            <dt className="text-secondary">{label}</dt>
            <dd className="min-w-0 truncate font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/* ---------- citizen ---------- */

function visitLabel(visit: { status: string; reschedulePending: boolean }) {
  if (visit.reschedulePending) return "Pending reschedule";
  if (visit.status === "SCHEDULED") return "Bring original documents";
  if (visit.status === "CONFIRMED") return "Confirmed visit";
  return "Declined";
}

function CitizenDashboard({
  profile,
  savedChecklists,
  savedWalkthroughs,
  applications,
  pendingReschedules,
  documentVisits,
  myOpenComplaints,
}: {
  profile: Profile;
  savedChecklists: DashboardData["savedChecklists"];
  savedWalkthroughs: DashboardData["savedWalkthroughs"];
  applications: DashboardData["applications"];
  pendingReschedules: DashboardData["pendingReschedules"];
  documentVisits: DashboardData["documentVisits"];
  myOpenComplaints: DashboardData["myOpenComplaints"];
}) {
  const needsAction = applications.filter(
    (a) => a.status === "REJECTED" || (a.afterApproval === "OFFICE_VISIT" && !a.visitDate),
  ).length;
  const pending = pendingReschedules.length;
  const scheduled = documentVisits.filter((visit) => visit.status === "SCHEDULED" && !visit.reschedulePending).length;
  return (
    <>
      <p className="mt-2 text-lg text-muted">
        {pending > 0
          ? `${pending === 1 ? "1 reschedule is" : `${pending} reschedules are`} waiting for the office.`
          : scheduled > 0
            ? `${scheduled === 1 ? "Your appointment is scheduled." : `${scheduled} appointments are scheduled.`} You can ask to move a time, and the office confirms the new one.`
            : needsAction === 0
              ? "Nothing is waiting on you. Your applications and deadlines will collect here."
              : needsAction === 1
                ? "1 application needs something from you."
                : `${needsAction} applications need something from you.`}
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Panel title="Applications">
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Link href="/appointments" className="font-semibold text-primary underline underline-offset-4">
              My appointments
            </Link>
            <Link href="/scam" className="font-semibold text-primary underline underline-offset-4">
              Scam Shield
            </Link>
            <Link href="/complaints" className="font-semibold text-primary underline underline-offset-4">
              {myOpenComplaints ? `${myOpenComplaints} open complaint${myOpenComplaints === 1 ? "" : "s"}` : "Complaints"}
            </Link>
          </div>
          {documentVisits.length > 0 && (
            <ul className="mt-3">
              {documentVisits.map((visit) => (
                <li key={visit.id} className="border-b border-line-item py-2.5 text-sm last:border-0">
                  <Link href={`/appointments/${visit.id}`} className="font-medium text-primary underline underline-offset-4">
                    {visitLabel(visit)} · {visit.service}
                  </Link>
                  <p className="text-secondary">{visit.office} · {visit.when}</p>
                </li>
              ))}
            </ul>
          )}
          {applications.length === 0 ? (
            <Empty>
              No applications yet.{" "}
              <Link href="/forms" className="font-semibold text-primary underline underline-offset-4">
                Fill in a form
              </Link>{" "}
              and follow its review here.
            </Empty>
          ) : (
            <ul className="mt-2">
              {applications.map((a) => (
                <li
                  key={a.id}
                  className="flex items-start justify-between gap-2 border-b border-line-item py-2.5 text-sm last:border-0"
                >
                  <Link
                    href={`/forms/${a.formSlug}`}
                    className="min-w-0 font-medium text-primary underline underline-offset-4"
                  >
                    {a.title}
                  </Link>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Renewal deadlines">
          <Empty>No deadlines tracked. Passport, licence and fitness renewals will be listed before they expire.</Empty>
        </Panel>
        <Panel title="Walkthrough progress">
          {savedWalkthroughs.length === 0 ? (
            <Empty>
              No guides started.{" "}
              <Link href="/walkthrough" className="font-semibold text-primary underline underline-offset-4">
                Open a step-by-step walkthrough
              </Link>{" "}
              and tick steps as you go.
            </Empty>
          ) : (
            <ul className="mt-2">
              {savedWalkthroughs.map(({ service, updatedAt, completedCount, total }) => (
                <li key={service.slug} className="border-b border-line-item py-2.5 text-sm last:border-0">
                  <Link
                    href={`/walkthrough/${service.slug}`}
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    {service.name}
                  </Link>
                  <span className="block text-secondary">
                    {completedCount} of {total} steps · Updated {formatDate(updatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Saved checklists">
          {savedChecklists.length === 0 ? (
            <Empty>
              No checklists saved.{" "}
              <Link href="/checklist" className="font-semibold text-primary underline underline-offset-4">
                Build one for a service
              </Link>{" "}
              and it is kept here.
            </Empty>
          ) : (
            <ul className="mt-2">
              {savedChecklists.map(({ service, updatedAt }) => (
                <li
                  key={service.slug}
                  className="flex items-center justify-between gap-3 border-b border-line-item py-2.5 text-sm last:border-0"
                >
                  <div>
                    <Link
                      href={`/checklist/${service.slug}`}
                      className="font-medium text-primary underline underline-offset-4"
                    >
                      {service.name}
                    </Link>
                    <span className="block text-secondary">Saved {formatDate(updatedAt)}</span>
                  </div>
                  <form action={deleteSavedChecklistAction}>
                    <input type="hidden" name="service" value={service.slug} />
                    <button
                      type="submit"
                      className="text-xs font-medium text-danger underline underline-offset-4 hover:opacity-80"
                    >
                      Delete
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <AccountPanel profile={profile} className="md:col-span-2" />
        <section className="rounded-2xl border border-line-protect bg-protect p-5">
          <span
            className="flex size-10 items-center justify-center rounded-full bg-shield text-verified"
            aria-hidden="true"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path
                d="M10 2.5 3.5 5v4.6c0 3.900 2.700 6.800 6.500 7.900 3.800-1.100 6.500-4 6.500-7.900V5L10 2.500Z"
                strokeLinejoin="round"
              />
              <path d="m7.200 10 2 2 3.600-3.800" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h2 className="mt-3 text-sm font-semibold">Your documents stay yours</h2>
          <p className="mt-1.5 text-sm text-notice-ink">
            Documents in your vault are private to you. Government employees and admins cannot open them.
          </p>
          <Link href="/vault" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">Open your document vault</Link>
        </section>
      </div>
    </>
  );
}

/* ---------- government employee ---------- */

function officeVisitLabel(visit: { status: string; reschedulePending: boolean }) {
  if (visit.reschedulePending) return "Pending reschedule";
  if (visit.status === "SCHEDULED") return "Appointment request";
  if (visit.status === "CONFIRMED") return "Confirmed";
  return "Declined";
}

function OfficeVisits({ visits }: { visits: DashboardData["officeVisits"] }) {
  const waiting = visits.filter((visit) => visit.status === "SCHEDULED" || visit.reschedulePending).length;
  return (
    <Panel title="Office visits">
      {visits.length === 0 ? (
        <Empty>No appointment requests yet. One appears here when a citizen submits a form.</Empty>
      ) : (
        <>
          <p className="mt-2 text-sm text-secondary">
            {waiting === 0
              ? "These times are for citizens to bring the original documents."
              : `${waiting === 1 ? "1 appointment request is" : `${waiting} appointment requests are`} waiting. Open one to approve, decline, or move it.`}
          </p>
          <ul className="mt-2">
            {visits.map((visit) => (
              <li key={visit.id} className="border-b border-line-item py-2.5 text-sm last:border-0">
                <Link href={`/appointments/${visit.id}`} className="font-medium text-primary underline underline-offset-4">
                  {officeVisitLabel(visit)} · {visit.service}
                </Link>
                <p className="text-secondary">{visit.citizen ? `${visit.citizen} · ` : ""}{visit.office} · {visit.when}</p>
              </li>
            ))}
          </ul>
          <Link href="/appointments" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">
            Manage all visits
          </Link>
        </>
      )}
    </Panel>
  );
}

function EmployeeDashboard({
  profile,
  toReview,
  officeVisits,
  complaintsWaiting,
}: {
  profile: Profile;
  toReview: number | null;
  officeVisits: DashboardData["officeVisits"];
  complaintsWaiting: DashboardData["complaintsWaiting"];
}) {
  const approved = profile.status === "ACTIVE";
  const rejected = profile.status === "REJECTED";
  // Step state: done, current, or upcoming.
  const steps = [
    { label: "Registration submitted", detail: formatDate(profile.createdAt), state: "done" },
    {
      label: "Admin review",
      detail: approved ? "Approved" : rejected ? "Not approved" : "An admin is checking your details",
      state: approved || rejected ? "done" : "current",
    },
    {
      label: "Department access",
      detail: approved ? `You manage ${profile.department ?? "your department"}` : "Available after approval",
      state: approved ? "done" : "upcoming",
    },
  ];

  return (
    <>
      <p className="mt-2 text-lg text-muted">
        {approved
          ? `You manage services and offices for ${profile.department ?? "your department"}.`
          : rejected
            ? "Your registration was not approved. Contact a CitizenDesk admin if you think this is a mistake."
            : "Your registration is waiting for an admin to approve it."}
      </p>

      <section className="timeline-card mt-8 rounded-2xl p-6 sm:p-7">
        <h2 className="text-sm font-semibold text-timeline-eyebrow">Registration progress</h2>
        <ol className="mt-5 grid gap-5 sm:grid-cols-3">
          {steps.map((step) => (
            <li key={step.label} className="flex gap-3" aria-current={step.state === "current" ? "step" : undefined}>
              <span
                className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${
                  step.state === "done" ? "bg-step-done" : step.state === "current" ? "bg-white" : "bg-white/[0.13]"
                }`}
                aria-hidden="true"
              >
                {step.state === "done" ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="white" strokeWidth="2">
                    <path d="m3 7.5 2.700 2.500L11 4.500" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <span
                    className={`size-2 rounded-full ${step.state === "current" ? "bg-timeline-dark" : "bg-white/40"}`}
                  />
                )}
              </span>
              <div>
                <p className="font-semibold text-white">{step.label}</p>
                <p className="text-sm text-timeline-detail">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {approved && (
          <>
            <Panel title="Applications to review">
              {toReview ? (
                <p className="mt-2 text-sm text-ink">
                  <span className="text-2xl text-heading tabular-nums">{toReview}</span>{" "}
                  {toReview === 1 ? "application is" : "applications are"} waiting for you.{" "}
                  <Link href="/applications" className="font-semibold text-primary underline underline-offset-4">
                    Open the queue
                  </Link>
                </p>
              ) : (
                <Empty>Nothing waiting. Applications for your department appear here when citizens submit them.</Empty>
              )}
            </Panel>
            <OfficeVisits visits={officeVisits} />
            <Panel title="Complaints routed to your office">
              {complaintsWaiting ? (
                <p className="mt-2 text-sm text-ink">
                  <span className="text-2xl text-heading tabular-nums">{complaintsWaiting}</span>{" "}
                  {complaintsWaiting === 1 ? "complaint needs" : "complaints need"} a response.{" "}
                  <Link href="/complaints" className="font-semibold text-primary underline underline-offset-4">
                    Open complaints
                  </Link>
                </p>
              ) : (
                <Empty>No complaints waiting for a reply.</Empty>
              )}
            </Panel>
            <Panel title="Your change proposals">
              <Empty>Nothing proposed yet. Changes to steps, fees and timelines go live after admin approval.</Empty>
            </Panel>
            <Panel title="Wait times to confirm">
              <Empty>No crowd-reported wait times for your offices.</Empty>
            </Panel>
          </>
        )}
        <AccountPanel profile={profile} className="md:col-span-2" />
      </div>
    </>
  );
}

/* ---------- admin ---------- */

function AdminDashboard({ overview, officeVisits }: { overview: NonNullable<DashboardData["admin"]>; officeVisits: DashboardData["officeVisits"] }) {
  const { counts, pending, recent, employees, departments, applications } = overview;
  const figures = [
    ["Waiting for approval", pending.length],
    ["Citizens", counts.citizens],
    ["Government employees", counts.employees],
    ["Admins", counts.admins],
  ] as const;

  return (
    <>
      <p className="mt-2 text-lg text-muted">
        {pending.length === 0
          ? "No government employee registrations are waiting for approval."
          : pending.length === 1
            ? "1 government employee registration is waiting for your approval."
            : `${pending.length} government employee registrations are waiting for your approval.`}
      </p>

      <dl className="panel mt-8 grid grid-cols-2 divide-line-divider max-md:divide-y md:grid-cols-4 md:divide-x">
        {figures.map(([label, value]) => (
          <div key={label} className="p-5">
            <dt className="text-sm text-secondary">{label}</dt>
            <dd className="mt-1 text-2xl text-heading tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid items-start gap-4 md:grid-cols-12">
        <Panel title="Departments and employee access" className="md:col-span-12">
          <p className="mt-2 text-sm text-secondary">Departments define which services and forms employees can manage.</p>
          <form action={createDepartmentAction} className="mt-4 flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="new-department">New department name</label>
            <input id="new-department" className="field-input max-w-md" name="name" placeholder="Add a department" minLength={2} maxLength={120} required />
            <button className="btn btn-primary" type="submit">Add department</button>
          </form>
          {overview.departmentUsage.length === 0 ? <Empty>No departments yet. Add one to begin assigning employees and forms.</Empty> : (
            <ul className="mt-4 grid gap-x-6 md:grid-cols-2">
              {overview.departmentUsage.map(department => <li key={department.name} className="border-b border-line-item py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{department.name}</p>
                    <p className="mt-1 text-sm text-secondary">{department.employees} employees · {department.forms} forms · {department.guides} guides · {department.offices} offices</p>
                    {department.deletionBlocker && <p className="mt-1 text-sm text-secondary">{department.deletionBlocker}</p>}
                  </div>
                  <form action={deleteDepartmentAction}>
                    <input type="hidden" name="name" value={department.name} />
                    <button className="btn btn-secondary btn-sm" type="submit" disabled={!!department.deletionBlocker}>Delete</button>
                  </form>
                </div>
              </li>)}
            </ul>
          )}
          {employees.length > 0 && <ul className="mt-4 grid gap-x-6 md:grid-cols-2">
            {employees.map(person => <li key={person.userId} className="border-b border-line-item py-3">
              <p className="font-medium text-ink">{person.name}</p>
              <p className="text-sm text-secondary">{person.email} · {person.department ?? "No department"}</p>
              <form action={changeEmployeeDepartmentAction} className="mt-2 flex gap-2">
                <input type="hidden" name="userId" value={person.userId} />
                <label className="sr-only" htmlFor={`employee-department-${person.userId}`}>Department for {person.name}</label>
                <select id={`employee-department-${person.userId}`} name="department" className="field-input min-w-0" defaultValue={person.department ?? ""} required>
                  <option value="" disabled>Choose department</option>
                  {departments.map(department => <option key={department} value={department}>{department}</option>)}
                </select>
                <button className="btn btn-secondary btn-sm" type="submit">Save</button>
              </form>
            </li>)}
          </ul>}
        </Panel>
        <Panel title="Employee registrations to review" className="md:col-span-7">
          {pending.length === 0 ? (
            <Empty>All caught up. New government employee sign-ups appear here for approval.</Empty>
          ) : (
            <ul className="mt-2">
              {pending.map((person) => (
                <li
                  key={person.userId}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-line-item py-3 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{person.name}</p>
                    <p className="truncate text-sm text-secondary">
                      {person.department} · {person.email} · {formatDate(person.createdAt)}
                    </p>
                  </div>
                  <form action={reviewEmployee} className="flex gap-2">
                    <input type="hidden" name="userId" value={person.userId} />
                    <button name="decision" value="reject" className="btn btn-secondary btn-sm">
                      Reject
                    </button>
                    <button name="decision" value="approve" className="btn btn-primary btn-sm">
                      Approve
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Newest accounts" className="md:col-span-5">
          <ul className="mt-2">
            {recent.map((person) => (
              <li
                key={person.userId}
                className="flex justify-between gap-3 border-b border-line-item py-2.5 text-sm last:border-0"
              >
                <span className="min-w-0 truncate font-medium text-ink">{person.name}</span>
                <span className="shrink-0 text-secondary">
                  {ROLE_LABEL[person.role]} · {formatDate(person.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="md:col-span-12">
          <OfficeVisits visits={officeVisits} />
        </div>
        <Panel title="Applications" className="md:col-span-12">
          <dl className="mt-2 grid grid-cols-3 gap-4">
            {(
              [
                ["Waiting for review", applications.waiting],
                ["Approved", applications.approved],
                ["Not approved", applications.rejected],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-secondary">{label}</dt>
                <dd className="mt-1 text-2xl text-heading tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <Link
            href="/applications"
            className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4"
          >
            See all applications
          </Link>
        </Panel>
      </div>
    </>
  );
}
