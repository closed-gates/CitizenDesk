// VIEW: complaint list for citizens, office staff, or admins.
import Link from "next/link";
import type { ComplaintListData } from "@/controllers/complaints";
import type { ComplaintCategory, ComplaintStatus } from "@/models/scam-rules";
import { AppHeader } from "./app-header";

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  FAKE_WEBSITE: "Fake website",
  UNOFFICIAL_AGENT: "Unofficial agent",
  BRIBE_DEMAND: "Bribe demand",
  OVERCHARGING: "Overcharging",
  SERVICE_DELAY: "Service delay or refusal",
  STAFF_MISCONDUCT: "Staff misconduct",
  OTHER: "Other",
};

const STATUS_LABELS: Record<ComplaintStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  INFO_REQUESTED: "Information requested",
  RESOLVED: "Resolved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const formatDate = (value: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(value);

export function ComplaintListView({ viewer, citizen, admin, complaints }: ComplaintListData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/complaints" />
      <main className="page-main">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Complaints</h1>
            <p className="page-lead">
              {citizen
                ? "File a formal complaint and track its reference number."
                : admin
                  ? "Every complaint across CitizenDesk."
                  : `Complaints routed to offices in ${viewer.department}.`}
            </p>
          </div>
          {citizen && <Link href="/complaints/new" className="btn btn-primary">File a complaint</Link>}
        </div>
        <section className="panel mt-8">
          {complaints.length === 0 ? (
            <p className="p-8 text-secondary">
              {citizen ? "No complaints yet." : "No complaints are waiting for your office."}
            </p>
          ) : (
            <ul className="divide-y divide-line-item px-5">
              {complaints.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <Link href={`/complaints/${item.id}`} className="font-semibold text-primary underline underline-offset-4">
                      {item.reference}
                    </Link>
                    <p className="text-sm text-secondary">
                      {CATEGORY_LABELS[item.category as ComplaintCategory]} · {STATUS_LABELS[item.status as ComplaintStatus]} · {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <Link href={`/complaints/${item.id}`} className="btn btn-secondary btn-sm">Open</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
