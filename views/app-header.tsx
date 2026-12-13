// VIEW: signed-in navigation. A second row keeps every role's links clear on crowded screens.
import Link from "next/link";
import { logOut } from "@/controllers/auth";
import type { Profile } from "@/models/profile";
import { LanguageToggle } from "./language-toggle";
import { Logo } from "./logo";
import { NavMenu, type NavGroup } from "./nav-menu";
import { NotificationBell } from "./notification-bell";

export const ROLE_LABEL = { CITIZEN: "Citizen", GOV_EMPLOYEE: "Government employee", ADMIN: "Admin" } as const;

// Categorized navigation groups per role so the top bar stays compact and readable.
const NAV_GROUPS: Record<Profile["role"], readonly NavGroup[]> = {
  CITIZEN: [
    {
      id: "prepare",
      label: "Prepare",
      items: [
        { href: "/directory", label: "Services directory" },
        { href: "/walkthrough", label: "Step-by-step guides" },
        { href: "/checklist", label: "Document checklists" },
        { href: "/prerequisites", label: "Prerequisite analyzer" },
        { href: "/fees", label: "Fee calculator" },
      ],
    },
    {
      id: "forms",
      label: "Forms & files",
      items: [
        { href: "/forms", label: "Application forms" },
        { href: "/form-guides", label: "Form guides" },
        { href: "/vault", label: "Document vault" },
        { href: "/documents", label: "Deadlines" },
      ],
    },
    {
      id: "offices",
      label: "Offices & visits",
      items: [
        { href: "/offices", label: "Office locator" },
        { href: "/appointments", label: "Appointments" },
        { href: "/appointments/queue", label: "Office queue" },
      ],
    },
    {
      id: "support",
      label: "Support & safety",
      items: [
        { href: "/scam", label: "Scam Shield" },
        { href: "/complaints", label: "Complaints" },
        { href: "/help", label: "Help Center & FAQs" },
      ],
    },
  ],
  GOV_EMPLOYEE: [
    {
      id: "prepare",
      label: "Prepare",
      items: [
        { href: "/walkthrough", label: "Step-by-step guides" },
        { href: "/checklist", label: "Document checklists" },
        { href: "/prerequisites", label: "Prerequisite analyzer" },
        { href: "/fees", label: "Fee calculator" },
      ],
    },
    {
      id: "forms",
      label: "Forms & review",
      items: [
        { href: "/forms", label: "Application forms" },
        { href: "/form-guides", label: "Form guides" },
        { href: "/applications", label: "Submitted applications" },
      ],
    },
    {
      id: "offices",
      label: "Offices & visits",
      items: [
        { href: "/offices", label: "Office locator" },
        { href: "/appointments", label: "Appointments" },
        { href: "/appointments/queue", label: "Office queue" },
      ],
    },
    {
      id: "support",
      label: "Support & safety",
      items: [
        { href: "/scam", label: "Scam Shield" },
        { href: "/complaints", label: "Complaints" },
        { href: "/help", label: "Help Center & FAQs" },
      ],
    },
  ],
  ADMIN: [
    {
      id: "prepare",
      label: "Prepare",
      items: [
        { href: "/walkthrough", label: "Step-by-step guides" },
        { href: "/checklist", label: "Document checklists" },
        { href: "/prerequisites", label: "Prerequisite analyzer" },
        { href: "/fees", label: "Fee calculator" },
      ],
    },
    {
      id: "forms",
      label: "Forms & records",
      items: [
        { href: "/forms", label: "Application forms" },
        { href: "/form-guides", label: "Form guides" },
        { href: "/applications", label: "Submitted applications" },
        { href: "/vault/recovery", label: "Vault recovery" },
      ],
    },
    {
      id: "offices",
      label: "Offices & visits",
      items: [
        { href: "/offices", label: "Office locator" },
        { href: "/appointments", label: "Appointments" },
        { href: "/appointments/queue", label: "Office queue" },
      ],
    },
    {
      id: "support",
      label: "Support & safety",
      items: [
        { href: "/scam", label: "Scam Shield" },
        { href: "/complaints", label: "Complaints" },
        { href: "/notifications/admin", label: "Notifications" },
        { href: "/help", label: "Help Center & FAQs" },
      ],
    },
  ],
};

export function AppHeader({
  name,
  role,
  current,
}: {
  name: string;
  role?: Profile["role"]; // absent while the account is not set up yet
  current?: string; // path of the section this page belongs to
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-line-header bg-frame/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-5 gap-y-0 px-4 py-2 lg:h-16 lg:flex-nowrap lg:py-0">
          <Link href="/dashboard" aria-label="CitizenDesk dashboard" className="shrink-0">
            <Logo className="text-brand-ink" />
          </Link>
          {role && <NavMenu groups={NAV_GROUPS[role]} current={current} />}
        <div className="flex shrink-0 items-center gap-2">
          <LanguageToggle />
          <Link href="/account" className="flex max-w-52 flex-col rounded-lg px-2 py-1 text-sm leading-tight hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" aria-label="Account details">
            <span className="truncate font-semibold text-ink" data-no-translate>{name}</span>
            {role && <span className="hidden text-xs text-secondary sm:block">{ROLE_LABEL[role]}</span>}
          </Link>
          <NotificationBell />
          <form action={logOut}>
            <button type="submit" className="btn btn-secondary btn-sm">
              Log out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

export function PublicHeader({ current }: { current?: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line-header bg-frame/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-2.5 sm:h-16 sm:py-0">
        <Link href="/help" aria-label="CitizenDesk" className="shrink-0">
          <Logo className="text-brand-ink" />
        </Link>
        <nav aria-label="Public" className="flex items-center gap-1 text-sm">
          {[
            ["/form-guides", "Form guides"],
            ["/help", "Help center"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
              className="rounded-md border-b-2 border-transparent px-3 py-2 whitespace-nowrap text-nav transition-colors duration-150 hover:bg-hover hover:text-ink aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-heading"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/login" className="btn btn-secondary btn-sm">
            Log in
          </Link>
          <Link href="/signup" className="btn btn-primary btn-sm">
            Sign up
          </Link>
        </div>
      </div>
    </header>
  );
}
