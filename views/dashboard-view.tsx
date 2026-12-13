// VIEW: the dashboard for every role. Renders what the controller hands it; no queries here.
import { changeEmployeeDepartmentAction, completeAccount, createDepartmentAction, deleteDepartmentAction, reviewEmployee } from "@/controllers/account";
import { deleteSavedChecklistAction } from "@/controllers/checklist-actions";
import type { DashboardData } from "@/controllers/dashboard";
import type { Profile } from "@/models/profile";
import { AccountTypeFields, PhoneField } from "./account-fields";
import { AuthForm } from "./auth-form";
import Link from "next/link";
import { AppHeader, ROLE_LABEL } from "./app-header";
import { Suspense } from "react";
import { DashboardAppsFilter } from "./dashboard-apps-filter";
import { DashboardSectionFocus } from "./dashboard-section-focus";
import { CitizenQueue } from "./queue-view";

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date);

const formatDayMonthYear = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

export function DashboardView({
  name,
  greeting,
  queue,
  initials,
  profile,
  admin,
  savedChecklists,
  renewals,
  savedWalkthroughs,
  applications,
  stats,
  pendingReschedules,
  documentVisits,
  nextAppointment,
  officeVisits,
  toReview,
  complaintsWaiting,
  myOpenComplaints,
  departments,
}: DashboardData) {
  const firstName = name.split(" ")[0] ?? name;

  return (
    <div className="page-shell">
      <AppHeader name={name} role={profile?.role} current="/dashboard" />

      <main className="page-main">
        {queue && <CitizenQueue queue={queue} compact />}
        {profile?.status === "ACTIVE" && profile.role !== "CITIZEN" && <Link href="/appointments/queue" className="btn btn-secondary mb-4">Today’s office queue</Link>}
        {!profile ? (
          <AccountSetup departments={departments} />
        ) : admin ? (
          <AdminDashboard
            name={firstName}
            greeting={greeting}
            initials={initials}
            profile={profile}
            overview={admin}
            officeVisits={officeVisits}
          />
        ) : profile.role === "GOV_EMPLOYEE" ? (
          <EmployeeDashboard
            name={firstName}
            greeting={greeting}
            initials={initials}
            profile={profile}
            toReview={toReview}
            officeVisits={officeVisits}
            complaintsWaiting={complaintsWaiting}
          />
        ) : (
          <CitizenDashboard
            name={firstName}
            greeting={greeting}
            initials={initials}
            profile={profile}
            savedChecklists={savedChecklists}
            renewals={renewals}
            savedWalkthroughs={savedWalkthroughs}
            applications={applications}
            stats={stats!}
            pendingReschedules={pendingReschedules}
            documentVisits={documentVisits}
            nextAppointment={nextAppointment}
            myOpenComplaints={myOpenComplaints}
          />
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

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-sm text-secondary">{children}</p>;
}

function Hero({
  eyebrow,
  greeting,
  name,
  lead,
  action,
}: {
  eyebrow: string;
  greeting: string;
  name: string;
  lead: string;
  action?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <span className="page-eyebrow">{eyebrow}</span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {greeting}, <span data-no-translate>{name}</span>
        </h1>
        <p className="page-lead">{lead}</p>
      </div>
      {action && (
        <Link href={action.href} className="btn btn-primary shrink-0 shadow-button">
          {action.label}
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </header>
  );
}

function StatGrid({
  items,
}: {
  items: { label: string; value: number; icon: "doc" | "clock" | "cal" | "check" }[];
}) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="panel flex items-center gap-3 p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-shield text-verified" aria-hidden="true">
            <StatIcon kind={item.icon} />
          </span>
          <div>
            <dd className="text-2xl font-bold tabular-nums text-heading">{item.value}</dd>
            <dt className="text-sm text-secondary">{item.label}</dt>
          </div>
        </div>
      ))}
    </dl>
  );
}

function StatIcon({ kind }: { kind: "doc" | "clock" | "cal" | "check" }) {
  if (kind === "clock") {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75">
        <circle cx="10" cy="10" r="7" />
        <path d="M10 6.5V10l2.5 1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "cal") {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75">
        <rect x="3.5" y="4.5" width="13" height="12" rx="2" />
        <path d="M3.5 8.5h13M7 3v3M13 3v3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "check") {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="m5.5 10.5 3 3 6-6.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M6 3.5h5.5L14.5 7v9.5H6V3.5Z" strokeLinejoin="round" />
      <path d="M11.5 3.5V7h3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ProfileCard({
  initials,
  profile,
}: {
  initials: string;
  profile: Profile;
}) {
  return (
    <section className="panel p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-14 items-center justify-center rounded-full bg-shield text-lg font-bold text-verified">
          {initials}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold text-heading" data-no-translate>{profile.name}</h2>
          <p className="text-sm text-secondary">
            {ROLE_LABEL[profile.role]} · Member since{" "}
            {new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "Asia/Dhaka" }).format(profile.createdAt)}
          </p>
        </div>
      </div>
      <dl className="mt-4">
        {[
          ["Email", profile.email],
          ["Phone", profile.phone ?? "—"],
          ...(profile.department ? [["Department", profile.department] as const] : []),
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line-item py-2.5 text-sm last:border-0">
            <dt className="text-secondary">{label}</dt>
            <dd className="min-w-0 truncate font-medium text-ink" data-no-translate>{value}</dd>
          </div>
        ))}
      </dl>
      <Link
        href="/account"
        className="mt-4 flex w-full items-center justify-between rounded-xl bg-hover px-4 py-3 text-sm font-semibold text-primary transition-colors duration-150 hover:bg-accent-surface"
      >
        Manage account
        <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

function HelpFab() {
  return (
    <Link
      href="/complaints"
      className="fixed right-5 bottom-5 z-30 flex size-12 items-center justify-center rounded-full bg-primary text-white shadow-button transition-transform duration-150 hover:bg-primary-hover active:scale-95"
      aria-label="Get help"
    >
      <span className="text-xl font-bold" aria-hidden="true">
        ?
      </span>
    </Link>
  );
}

/* ---------- citizen ---------- */

function ExpiryReminders({ renewals }: { renewals: DashboardData["renewals"] }) {
  const { upcoming, overdue } = renewals;
  return (
    <section id="expiry-reminders" className="panel scroll-mt-24 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight text-heading">Expiry reminders</h2>
        <Link href="/documents" className="text-sm font-semibold text-primary underline underline-offset-4">
          Add a reminder
        </Link>
      </div>
      {overdue > 0 && (
        <p className="mt-3 text-sm font-semibold text-danger">
          {overdue === 1
            ? "1 document is past its expiry date."
            : overdue + " documents are past their expiry date."}
        </p>
      )}
      {upcoming.length === 0 ? (
        <Empty>
          {overdue > 0
            ? "No upcoming expiry reminders."
            : "No expiry reminders yet. Add one from Tracked documents."}
        </Empty>
      ) : (
        <ul className="mt-3 divide-y divide-line-item">
          {upcoming.map((document) => {
            const href = document.serviceSlug ? `/forms/${document.serviceSlug}` : "/documents";
            return (
              <li key={document.id} className="py-3">
                <Link href={href} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span
                    className="min-w-0 break-words font-semibold text-heading underline-offset-4 hover:underline"
                    data-no-translate
                  >
                    {document.title}
                  </span>
                  <span className="text-sm text-secondary">
                    Expires{" "}
                    <time dateTime={document.expiryOn}>
                      {formatDayMonthYear(new Date(document.expiryOn + "T00:00:00Z"))}
                    </time>
                    {" · "}
                    {document.daysUntil === 0
                      ? "Due today"
                      : document.daysUntil === 1
                        ? "Due tomorrow"
                        : "In " + document.daysUntil + " days"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CitizenDashboard({
  name,
  greeting,
  initials,
  profile,
  savedChecklists,
  renewals,
  savedWalkthroughs,
  applications,
  stats,
  pendingReschedules,
  documentVisits,
  nextAppointment,
  myOpenComplaints,
}: {
  name: string;
  greeting: string;
  initials: string;
  profile: Profile;
  savedChecklists: DashboardData["savedChecklists"];
  renewals: DashboardData["renewals"];
  savedWalkthroughs: DashboardData["savedWalkthroughs"];
  applications: DashboardData["applications"];
  stats: NonNullable<DashboardData["stats"]>;
  pendingReschedules: DashboardData["pendingReschedules"];
  documentVisits: DashboardData["documentVisits"];
  nextAppointment: DashboardData["nextAppointment"];
  myOpenComplaints: DashboardData["myOpenComplaints"];
}) {
  const attention = pendingReschedules[0];
  const lead =
    stats.actionNeeded > 0
      ? stats.actionNeeded === 1
        ? "1 item needs your attention today."
        : `${stats.actionNeeded} items need your attention today.`
      : attention
        ? "A visit time is waiting for the office to confirm."
        : "Here’s what needs your attention today.";

  return (
    <div className="space-y-6">
      <Suspense fallback={null}>
        <DashboardSectionFocus />
      </Suspense>
      <Hero
        eyebrow="Citizen dashboard"
        greeting={greeting}
        name={name}
        lead={lead}
        action={{ href: "/directory", label: "Start a new service" }}
      />

      {attention && (
        <aside className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-danger-surface/70 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger-surface text-danger" aria-hidden="true">
            <StatIcon kind="cal" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-danger">Your appointment needs to be rescheduled</p>
            <p className="text-sm text-notice-ink">
              {attention.service} · {attention.office}
            </p>
          </div>
          <Link
            href={`/appointments/${attention.id}`}
            className="text-sm font-semibold text-danger underline underline-offset-4"
          >
            Choose a new time
          </Link>
        </aside>
      )}

      <StatGrid
        items={[
          { label: "Active applications", value: stats.activeApplications, icon: "doc" },
          { label: "Action needed", value: stats.actionNeeded, icon: "clock" },
          { label: "Upcoming appointment", value: stats.upcomingAppointments, icon: "cal" },
          { label: "Saved checklists", value: stats.savedChecklists, icon: "check" },
        ]}
      />

      <DashboardAppsFilter applications={applications} />

      <ExpiryReminders renewals={renewals} />

      <section className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-heading">Saved checklists</h2>
            <p className="mt-1 text-sm text-secondary">Documents and steps you’re preparing.</p>
          </div>
          <Link href="/checklist" className="text-sm font-semibold text-primary underline underline-offset-4">
            Browse checklists
          </Link>
        </div>
        {savedChecklists.length === 0 ? (
          <Empty>
            No checklists saved yet.{" "}
            <Link href="/checklist" className="font-semibold text-primary underline underline-offset-4">
              Build one for a service
            </Link>{" "}
            and it stays here.
          </Empty>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {savedChecklists.map(({ service, updatedAt }) => (
              <li key={service.slug} className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-shield text-verified" aria-hidden="true">
                  <StatIcon kind="check" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/checklist/${service.slug}`}
                    className="font-semibold text-heading underline-offset-4 hover:underline"
                  >
                    {service.name}
                  </Link>
                  <p className="text-sm text-secondary">Saved {formatDate(updatedAt)}</p>
                </div>
                <form action={deleteSavedChecklistAction}>
                  <input type="hidden" name="service" value={service.slug} />
                  <button
                    type="submit"
                    className="rounded-lg p-1.5 text-secondary transition-colors duration-150 hover:bg-hover hover:text-danger"
                    aria-label={`Remove ${service.name}`}
                  >
                    ×
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {savedWalkthroughs.length > 0 && (
        <section className="panel p-5">
          <h2 className="text-lg font-bold tracking-tight text-heading">Walkthrough progress</h2>
          <p className="mt-1 text-sm text-secondary">Guides you have started.</p>
          <ul className="mt-4">
            {savedWalkthroughs.map(({ service, updatedAt, completedCount, total }) => (
              <li key={service.slug} className="border-b border-line-item py-2.5 text-sm last:border-0">
                <Link href={`/walkthrough/${service.slug}`} className="font-semibold text-primary underline underline-offset-4">
                  {service.name}
                </Link>
                <span className="block text-secondary">
                  {completedCount} of {total} steps · Updated {formatDate(updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel overflow-hidden p-0">
        <div className="border-b border-line-item bg-total px-5 py-3">
          <h2 className="text-xs font-bold tracking-[0.14em] text-selected uppercase">Next appointment</h2>
        </div>
        {nextAppointment ? (
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex size-16 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border border-line bg-frame text-center">
              <span className="w-full bg-primary px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                {nextAppointment.month}
              </span>
              <span className="text-2xl font-bold tabular-nums text-heading">{nextAppointment.day}</span>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-heading">{nextAppointment.service}</h3>
              <p className="text-sm text-secondary">
                {nextAppointment.when}
                <span className="block">{nextAppointment.office}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/appointments/${nextAppointment.id}`} className="btn btn-secondary btn-sm">
                View details
              </Link>
              <Link href="/offices" className="btn btn-secondary btn-sm">
                Get directions
              </Link>
            </div>
          </div>
        ) : documentVisits.some((visit) => visit.reschedulePending) ? (
          <p className="px-5 py-6 text-sm text-secondary">
            Your visit time is waiting for the office to confirm a reschedule.{" "}
            <Link href="/appointments" className="font-semibold text-primary underline underline-offset-4">
              Open appointments
            </Link>
          </p>
        ) : (
          <p className="px-5 py-6 text-sm text-secondary">
            No upcoming office visit. One appears here after an approved application needs originals in person.
          </p>
        )}
      </section>

      <section className="panel p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-heading">Quick access</h2>
          <p className="text-sm text-secondary">Common tasks</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            { href: "/directory", label: "Start a service", icon: "doc" as const },
            { href: "/appointments", label: "Book appointment", icon: "cal" as const },
            { href: "/checklist", label: "Saved checklists", icon: "check" as const },
            { href: "/vault", label: "Document vault", icon: "doc" as const },
          ].map((item) => (
            <Link
              key={item.href + item.label}
              href={item.href}
              className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3.5 transition-colors duration-150 hover:bg-hover"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-selected-surface text-verified" aria-hidden="true">
                <StatIcon kind={item.icon} />
              </span>
              <span className="font-semibold text-heading">{item.label}</span>
            </Link>
          ))}
        </div>
        {myOpenComplaints !== null && myOpenComplaints > 0 && (
          <p className="mt-4 text-sm text-secondary">
            You have {myOpenComplaints} open complaint{myOpenComplaints === 1 ? "" : "s"}.{" "}
            <Link href="/complaints" className="font-semibold text-primary underline underline-offset-4">
              Open complaints
            </Link>
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <ProfileCard initials={initials} profile={profile} />
        <section className="rounded-2xl bg-timeline-dark p-5 text-white shadow-timeline">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/15" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M10 2.5 3.5 5v4.6c0 3.9 2.7 6.8 6.5 7.9 3.8-1.1 6.5-4 6.5-7.9V5L10 2.5Z" strokeLinejoin="round" />
              <path d="m7.2 10 2 2 3.6-3.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h2 className="mt-3 text-lg font-bold text-white">Your documents stay yours</h2>
          <p className="mt-1.5 text-sm text-timeline-detail">
            Files in your vault are encrypted and private to you.
          </p>
          <Link href="/vault" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-white underline underline-offset-4">
            Open document vault <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>

      <HelpFab />
    </div>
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
    <section className="panel p-5">
      <h2 className="text-lg font-bold tracking-tight text-heading">Office visits</h2>
      {visits.length === 0 ? (
        <Empty>No appointment requests yet. One appears here when a citizen submits a form.</Empty>
      ) : (
        <>
          <p className="mt-2 text-sm text-secondary">
            {waiting === 0
              ? "These times are for citizens to bring the original documents."
              : `${waiting === 1 ? "1 appointment request is" : `${waiting} appointment requests are`} waiting. Open one to approve, decline, or move it.`}
          </p>
          <ul className="mt-3">
            {visits.map((visit) => (
              <li key={visit.id} className="border-b border-line-item py-2.5 text-sm last:border-0">
                <Link href={`/appointments/${visit.id}`} className="font-semibold text-primary underline underline-offset-4">
                  {officeVisitLabel(visit)} · {visit.service}
                </Link>
                <p className="text-secondary">
                  {visit.citizen ? <><span data-no-translate>{visit.citizen}</span> · </> : ""}
                  {visit.office} · {visit.when}
                </p>
              </li>
            ))}
          </ul>
          <Link href="/appointments" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">
            Manage all visits
          </Link>
        </>
      )}
    </section>
  );
}

function EmployeeDashboard({
  name,
  greeting,
  initials,
  profile,
  toReview,
  officeVisits,
  complaintsWaiting,
}: {
  name: string;
  greeting: string;
  initials: string;
  profile: Profile;
  toReview: number | null;
  officeVisits: DashboardData["officeVisits"];
  complaintsWaiting: DashboardData["complaintsWaiting"];
}) {
  const approved = profile.status === "ACTIVE";
  const rejected = profile.status === "REJECTED";
  const steps = [
    { label: "Registration submitted", detail: formatDate(profile.createdAt), state: "done" as const },
    {
      label: "Admin review",
      detail: approved ? "Approved" : rejected ? "Not approved" : "An admin is checking your details",
      state: (approved || rejected ? "done" : "current") as "done" | "current" | "upcoming",
    },
    {
      label: "Department access",
      detail: approved ? `You manage ${profile.department ?? "your department"}` : "Available after approval",
      state: (approved ? "done" : "upcoming") as "done" | "current" | "upcoming",
    },
  ];

  return (
    <div className="space-y-6">
      <Hero
        eyebrow="Employee dashboard"
        greeting={greeting}
        name={name}
        lead={
          approved
            ? `You manage services and offices for ${profile.department ?? "your department"}.`
            : rejected
              ? "Your registration was not approved. Contact a CitizenDesk admin if you think this is a mistake."
              : "Your registration is waiting for an admin to approve it."
        }
        action={approved ? { href: "/applications", label: "Open review queue" } : undefined}
      />

      <section className="timeline-card rounded-2xl p-6 sm:p-7">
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
                    <path d="m3 7.5 2.7 2.5L11 4.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <span className={`size-2 rounded-full ${step.state === "current" ? "bg-timeline-dark" : "bg-white/40"}`} />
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

      {approved && (
        <>
          <StatGrid
            items={[
              { label: "Applications to review", value: toReview ?? 0, icon: "doc" },
              {
                label: "Visit requests waiting",
                value: officeVisits.filter((visit) => visit.status === "SCHEDULED" || visit.reschedulePending).length,
                icon: "cal",
              },
              { label: "Complaints waiting", value: complaintsWaiting ?? 0, icon: "clock" },
              { label: "Office visits listed", value: officeVisits.length, icon: "check" },
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="panel p-5">
              <h2 className="text-lg font-bold tracking-tight text-heading">Applications to review</h2>
              {toReview ? (
                <p className="mt-2 text-sm text-ink">
                  <span className="text-2xl font-bold tabular-nums text-heading">{toReview}</span>{" "}
                  {toReview === 1 ? "application is" : "applications are"} waiting.{" "}
                  <Link href="/applications" className="font-semibold text-primary underline underline-offset-4">
                    Open the queue
                  </Link>
                </p>
              ) : (
                <Empty>Nothing waiting. Applications for your department appear here when citizens submit them.</Empty>
              )}
            </section>
            <OfficeVisits visits={officeVisits} />
            <section className="panel p-5">
              <h2 className="text-lg font-bold tracking-tight text-heading">Complaints routed to your office</h2>
              {complaintsWaiting ? (
                <p className="mt-2 text-sm text-ink">
                  <span className="text-2xl font-bold tabular-nums text-heading">{complaintsWaiting}</span>{" "}
                  {complaintsWaiting === 1 ? "complaint needs" : "complaints need"} a response.{" "}
                  <Link href="/complaints" className="font-semibold text-primary underline underline-offset-4">
                    Open complaints
                  </Link>
                </p>
              ) : (
                <Empty>No complaints waiting for a reply.</Empty>
              )}
            </section>
            <ProfileCard initials={initials} profile={profile} />
          </div>
        </>
      )}

      {!approved && <ProfileCard initials={initials} profile={profile} />}
      <HelpFab />
    </div>
  );
}

/* ---------- admin ---------- */

function AdminDashboard({
  name,
  greeting,
  initials,
  profile,
  overview,
  officeVisits,
}: {
  name: string;
  greeting: string;
  initials: string;
  profile: Profile;
  overview: NonNullable<DashboardData["admin"]>;
  officeVisits: DashboardData["officeVisits"];
}) {
  const { counts, pending, recent, employees, departments, applications } = overview;

  return (
    <div className="space-y-6">
      <Hero
        eyebrow="Admin dashboard"
        greeting={greeting}
        name={name}
        lead={
          pending.length === 0
            ? "No government employee registrations are waiting for approval."
            : pending.length === 1
              ? "1 government employee registration is waiting for your approval."
              : `${pending.length} government employee registrations are waiting for your approval.`
        }
        action={{ href: "/applications", label: "See applications" }}
      />

      <StatGrid
        items={[
          { label: "Waiting for approval", value: pending.length, icon: "clock" },
          { label: "Citizens", value: counts.citizens, icon: "check" },
          { label: "Government employees", value: counts.employees, icon: "doc" },
          { label: "Admins", value: counts.admins, icon: "cal" },
        ]}
      />

      <section className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-heading">Form Guides &amp; Help Center</h2>
          <p className="mt-1 text-sm text-secondary">
            Manage annotated form guides, official blank form links, and Help Center FAQs.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/form-guides/manage" className="btn btn-secondary btn-sm">
            Manage form guides
          </Link>
          <Link href="/help/manage" className="btn btn-secondary btn-sm">
            Manage Help Center
          </Link>
        </div>
      </section>

      <section className="panel p-5">
        <h2 className="text-lg font-bold tracking-tight text-heading">Departments and employee access</h2>
        <p className="mt-2 text-sm text-secondary">Departments define which services and forms employees can manage.</p>
        <form action={createDepartmentAction} className="mt-4 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="new-department">
            New department name
          </label>
          <input
            id="new-department"
            className="field-input max-w-md"
            name="name"
            placeholder="Add a department"
            minLength={2}
            maxLength={120}
            required
          />
          <button className="btn btn-primary" type="submit">
            Add department
          </button>
        </form>
        {overview.departmentUsage.length === 0 ? (
          <Empty>No departments yet. Add one to begin assigning employees and forms.</Empty>
        ) : (
          <ul className="mt-4 grid gap-x-6 md:grid-cols-2">
            {overview.departmentUsage.map((department) => (
              <li key={department.name} className="border-b border-line-item py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{department.name}</p>
                    <p className="mt-1 text-sm text-secondary">
                      {department.employees} employees · {department.forms} forms · {department.guides} guides ·{" "}
                      {department.offices} offices
                    </p>
                    {department.deletionBlocker && (
                      <p className="mt-1 text-sm text-secondary">{department.deletionBlocker}</p>
                    )}
                  </div>
                  <form action={deleteDepartmentAction}>
                    <input type="hidden" name="name" value={department.name} />
                    <button className="btn btn-secondary btn-sm" type="submit" disabled={!!department.deletionBlocker}>
                      Delete
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        {employees.length > 0 && (
          <ul className="mt-4 grid gap-x-6 md:grid-cols-2">
            {employees.map((person) => (
              <li key={person.userId} className="border-b border-line-item py-3">
                <p className="font-medium text-ink" data-no-translate>{person.name}</p>
                <p className="text-sm text-secondary" data-no-translate>
                  {person.email} · {person.department ?? "No department"}
                </p>
                <form action={changeEmployeeDepartmentAction} className="mt-2 flex gap-2">
                  <input type="hidden" name="userId" value={person.userId} />
                  <label className="sr-only" htmlFor={`employee-department-${person.userId}`}>
                    Department for {person.name}
                  </label>
                  <select
                    id={`employee-department-${person.userId}`}
                    name="department"
                    className="field-input min-w-0"
                    defaultValue={person.department ?? ""}
                    required
                  >
                    <option value="" disabled>
                      Choose department
                    </option>
                    {departments.map((department) => (
                      <option key={department} value={department}>
                        {department}
                      </option>
                    ))}
                  </select>
                  <button className="btn btn-secondary btn-sm" type="submit">
                    Save
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section className="panel p-5 lg:col-span-7">
          <h2 className="text-lg font-bold tracking-tight text-heading">Employee registrations to review</h2>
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
                    <p className="truncate font-medium text-ink" data-no-translate>{person.name}</p>
                    <p className="truncate text-sm text-secondary" data-no-translate>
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
        </section>

        <section className="panel p-5 lg:col-span-5">
          <h2 className="text-lg font-bold tracking-tight text-heading">Newest accounts</h2>
          <ul className="mt-2">
            {recent.map((person) => (
              <li key={person.userId} className="flex justify-between gap-3 border-b border-line-item py-2.5 text-sm last:border-0">
                <span className="min-w-0 truncate font-medium text-ink" data-no-translate>{person.name}</span>
                <span className="shrink-0 text-secondary">
                  {ROLE_LABEL[person.role]} · {formatDate(person.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="lg:col-span-12">
          <OfficeVisits visits={officeVisits} />
        </div>

        <section className="panel p-5 lg:col-span-12">
          <h2 className="text-lg font-bold tracking-tight text-heading">Applications</h2>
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
                <dd className="mt-1 text-2xl font-bold tabular-nums text-heading">{value}</dd>
              </div>
            ))}
          </dl>
          <Link href="/applications" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">
            See all applications
          </Link>
        </section>
      </div>

      <ProfileCard initials={initials} profile={profile} />
      <HelpFab />
    </div>
  );
}
