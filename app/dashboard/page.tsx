import type { Metadata } from "next";
import { logOut } from "@/app/(auth)/actions";
import { AccountTypeFields, PhoneField } from "@/components/account-fields";
import { AuthForm } from "@/components/auth-form";
import { Logo } from "@/components/logo";
import { prisma } from "@/lib/db";
import type { Profile } from "@/lib/generated/prisma/client";
import { getSessionProfile } from "@/lib/profile";
import { isActiveAdmin } from "@/lib/roles";
import { completeAccount, reviewEmployee } from "./actions";

export const metadata: Metadata = { title: "Dashboard" };
// Every byte of this page depends on who is signed in, so it renders per request.
export const instant = false;

const ROLE_LABEL = { CITIZEN: "Citizen", GOV_EMPLOYEE: "Government employee", ADMIN: "Admin" } as const;
const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date);

export default async function DashboardPage() {
  const { user, profile } = await getSessionProfile();
  const firstName = user.name.split(" ")[0];

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line-header bg-frame">
        <div className="mx-auto flex h-14 max-w-[1132px] items-center justify-between gap-4 px-4">
          <Logo className="text-brand" />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-secondary sm:block">
              {user.name}
              {profile && ` · ${ROLE_LABEL[profile.role]}`}
            </span>
            <form action={logOut}>
              <button type="submit" className="btn btn-secondary btn-sm">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1132px] px-4 pt-10 pb-16">
        {!profile ? (
          <AccountSetup />
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Hello, {firstName}.</h1>
            {isActiveAdmin(profile) ? (
              <AdminDashboard />
            ) : profile.role === "GOV_EMPLOYEE" ? (
              <EmployeeDashboard profile={profile} />
            ) : (
              <CitizenDashboard profile={profile} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

/* ---------- account setup (signed in, no account type chosen yet) ---------- */

function AccountSetup() {
  return (
    <div className="panel mx-auto max-w-[480px] p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">Finish setting up your account</h1>
      <p className="mt-2 text-secondary">Tell us how you will use CitizenDesk. You only do this once.</p>
      <AuthForm action={completeAccount} submitLabel="Continue" pendingLabel="Saving…" google={false}>
        <div className="signup-fields space-y-4">
          <AccountTypeFields />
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

function CitizenDashboard({ profile }: { profile: Profile }) {
  return (
    <>
      <p className="mt-2 text-lg text-muted">
        Nothing is waiting on you. Your applications and deadlines will collect here.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Panel title="Applications">
          <Empty>No applications yet. When you start a service, each stage of it shows up here.</Empty>
        </Panel>
        <Panel title="Renewal deadlines">
          <Empty>No deadlines tracked. Passport, licence and fitness renewals will be listed before they expire.</Empty>
        </Panel>
        <Panel title="Saved checklists">
          <Empty>No checklists saved. Document checklists you build for a service are kept here.</Empty>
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
        </section>
      </div>
    </>
  );
}

/* ---------- government employee ---------- */

function EmployeeDashboard({ profile }: { profile: Profile }) {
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

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {approved && (
          <>
            <Panel title="Complaints routed to your office">
              <Empty>No complaints waiting for a reply.</Empty>
            </Panel>
            <Panel title="Your change proposals">
              <Empty>Nothing proposed yet. Changes to steps, fees and timelines go live after admin approval.</Empty>
            </Panel>
            <Panel title="Wait times to confirm">
              <Empty>No crowd-reported wait times for your offices.</Empty>
            </Panel>
          </>
        )}
        <AccountPanel profile={profile} className="md:col-span-3" />
      </div>
    </>
  );
}

/* ---------- admin ---------- */

async function AdminDashboard() {
  const [counts, pending, recent] = await Promise.all([
    prisma.profile.groupBy({ by: ["role"], _count: true }),
    prisma.profile.findMany({ where: { role: "GOV_EMPLOYEE", status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    prisma.profile.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
  ]);
  const count = (role: Profile["role"]) => counts.find((c) => c.role === role)?._count ?? 0;
  const figures = [
    ["Waiting for approval", pending.length],
    ["Citizens", count("CITIZEN")],
    ["Government employees", count("GOV_EMPLOYEE")],
    ["Admins", count("ADMIN")],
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
      </div>
    </>
  );
}
