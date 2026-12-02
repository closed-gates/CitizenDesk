// VIEW: the top bar on every signed-in page.
import Link from "next/link";
import { logOut } from "@/controllers/auth";
import type { Profile } from "@/models/profile";
import { Logo } from "./logo";

export const ROLE_LABEL = { CITIZEN: "Citizen", GOV_EMPLOYEE: "Government employee", ADMIN: "Admin" } as const;

// Citizens fill in forms; employees and admins work through submitted applications.
const NAV = {
  CITIZEN: [
    ["/dashboard", "Dashboard"],
    ["/directory", "Services"],
    ["/walkthrough", "Guides"],
    ["/checklist", "Checklists"],
    ["/fees", "Fee calculator"],
    ["/offices", "Offices"],
    ["/forms", "Forms"],
  ],
  GOV_EMPLOYEE: [
    ["/dashboard", "Dashboard"],
    ["/walkthrough", "Guides"],
    ["/checklist", "Checklists"],
    ["/fees", "Fee calculator"],
    ["/offices", "Offices"],
    ["/forms", "Forms"],
    ["/applications", "Applications"],
  ],
  ADMIN: [
    ["/dashboard", "Dashboard"],
    ["/walkthrough", "Guides"],
    ["/checklist", "Checklists"],
    ["/fees", "Fee calculator"],
    ["/offices", "Offices"],
    ["/forms", "Forms"],
    ["/applications", "Applications"],
  ],
} as const;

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
      <div className="mx-auto flex max-w-[1132px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 sm:h-14 sm:flex-nowrap sm:py-0">
        {/* On phones the nav wraps onto its own row under the logo and log-out button. */}
        <div className="contents sm:flex sm:min-w-0 sm:items-center sm:gap-6">
          <Link href="/dashboard" aria-label="CitizenDesk dashboard" className="shrink-0">
            <Logo className="text-brand-ink" />
          </Link>
          {role && (
            <nav
              aria-label="Main"
              className="order-last -mx-2.5 flex basis-full gap-1 text-sm sm:order-none sm:mx-0 sm:basis-auto"
            >
              {NAV[role].map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={current === href ? "page" : undefined}
                  className="rounded-lg px-2.5 py-1.5 whitespace-nowrap text-nav transition-colors duration-150 hover:bg-hover hover:text-ink aria-[current=page]:bg-accent-surface aria-[current=page]:font-semibold aria-[current=page]:text-heading"
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden text-sm text-secondary lg:block">
            {name}
            {role && ` · ${ROLE_LABEL[role]}`}
          </span>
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
