// VIEW: signed-in navigation. A second row keeps every role's links clear on crowded screens.
import Link from "next/link";
import { logOut } from "@/controllers/auth";
import type { Profile } from "@/models/profile";
import { Logo } from "./logo";
import { LanguageToggle } from "./language-toggle";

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
    ["/appointments", "Appointments"],
    ["/forms", "Forms"],
    ["/scam", "Scam Shield"],
    ["/complaints", "Complaints"],
    ["/faq", "FAQ"],
    ["/vault", "Document vault"],
  ],
  GOV_EMPLOYEE: [
    ["/dashboard", "Dashboard"],
    ["/walkthrough", "Guides"],
    ["/checklist", "Checklists"],
    ["/fees", "Fee calculator"],
    ["/offices", "Offices"],
    ["/appointments", "Appointments"],
    ["/forms", "Forms"],
    ["/applications", "Applications"],
    ["/scam", "Scam Shield"],
    ["/complaints", "Complaints"],
    ["/faq", "FAQ"],
  ],
  ADMIN: [
    ["/dashboard", "Dashboard"],
    ["/walkthrough", "Guides"],
    ["/checklist", "Checklists"],
    ["/fees", "Fee calculator"],
    ["/offices", "Offices"],
    ["/appointments", "Appointments"],
    ["/forms", "Forms"],
    ["/applications", "Applications"],
    ["/scam", "Scam Shield"],
    ["/complaints", "Complaints"],
    ["/faq", "FAQ"],
    ["/vault/recovery", "Vault recovery"],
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
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-5 gap-y-0 px-4 py-2">
          <Link href="/dashboard" aria-label="CitizenDesk dashboard" className="shrink-0">
            <Logo className="text-brand-ink" />
          </Link>
          {role && (
            <nav
              aria-label="Main"
              className="order-last -mx-4 flex min-w-0 basis-[calc(100%+2rem)] gap-1 overflow-x-auto border-t border-line-header px-3 pt-2 text-sm [scrollbar-width:thin]"
            >
              {NAV[role].map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={current === href ? "page" : undefined}
                  className="rounded-md border-b-2 border-transparent px-2.5 py-2 whitespace-nowrap text-nav transition-colors duration-150 hover:bg-hover hover:text-ink aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-heading"
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
        <div className="flex shrink-0 items-center gap-2">
          <LanguageToggle />
          <Link href="/account" className="flex max-w-52 flex-col rounded-lg px-2 py-1 text-sm leading-tight hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" aria-label="Account details">
            <span className="truncate font-semibold text-ink" data-no-translate>{name}</span>
            {role && <span className="hidden text-xs text-secondary sm:block">{ROLE_LABEL[role]}</span>}
          </Link>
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
