"use client";
// VIEW: Scam Shield link checker, scam tips, and report form.
import Link from "next/link";
import { useActionState } from "react";
import { checkSourceAction, reportScamAction, type LookupState } from "@/controllers/scam-actions";
import type { ScamShieldData } from "@/controllers/scam";
import type { DraftState } from "@/controllers/types";
import { AppHeader } from "./app-header";

export function ScamShieldView({ viewer, canManage, myReports }: ScamShieldData) {
  const [lookup, checkAction, checking] = useActionState<LookupState, FormData>(checkSourceAction, null);
  const [report, reportAction, reporting] = useActionState<DraftState, FormData>(reportScamAction, null);

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/scam" />
      <main className="page-main">
        <span className="page-eyebrow">Stay safe online</span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Scam Shield</h1>
        <p className="page-lead">
          Check a website, email, or phone against CitizenDesk&apos;s official government list before you share personal details or pay anyone.
        </p>
        {canManage && (
          <Link href="/scam/manage" className="btn btn-secondary mt-4">
            Manage official domains and watchlist
          </Link>
        )}

        <section className="panel mt-8 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Check a source</h2>
          <form action={checkAction} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="field-label min-w-0 flex-1">
              Website, domain, email, or phone
              <input className="field-input mt-1" name="query" required maxLength={500} placeholder="epassport.gov.bd" />
            </label>
            <button className="btn btn-primary" type="submit" disabled={checking}>
              {checking ? "Checking…" : "Check"}
            </button>
          </form>
          {lookup?.error && <p role="alert" className="mt-3 text-sm text-danger">{lookup.error}</p>}
          {lookup?.verdict === "VERIFIED" && (
            <div className="mt-4 rounded-xl border border-line-protect bg-protect p-4">
              <p className="font-semibold text-verified">Verified</p>
              <p className="mt-1 text-sm text-notice-ink">{lookup.message}</p>
              <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                <div><dt className="text-secondary">Matched</dt><dd className="font-medium text-ink">{lookup.normalized}</dd></div>
                {lookup.department && <div><dt className="text-secondary">Department</dt><dd className="font-medium text-ink">{lookup.department}</dd></div>}
                {lookup.serviceSlug && <div><dt className="text-secondary">Linked service</dt><dd className="font-medium text-ink"><Link className="text-primary underline underline-offset-4" href={`/directory/${lookup.serviceSlug}`}>{lookup.serviceSlug}</Link></dd></div>}
                {lookup.lastVerifiedAt && <div><dt className="text-secondary">Last verified</dt><dd className="font-medium text-ink">{lookup.lastVerifiedAt}</dd></div>}
              </dl>
            </div>
          )}
          {lookup?.verdict === "SCAM" && (
            <div className="mt-4 rounded-xl border border-danger/20 bg-danger-surface p-4" role="alert">
              <p className="font-semibold text-danger">Scam</p>
              <p className="mt-1 text-sm text-ink">{lookup.message}</p>
              {lookup.knownScam && lookup.scamReason && (
                <p className="mt-2 text-sm text-ink"><span className="font-semibold">Reported as a known scam:</span> {lookup.scamReason}</p>
              )}
            </div>
          )}
          {(lookup?.verdict === "VERIFIED" || lookup?.verdict === "SCAM") && (
            <p className="mt-3 text-sm text-secondary">
              Find the real official source in the{" "}
              <Link href="/directory" className="font-semibold text-primary underline underline-offset-4">Service Directory</Link>.
            </p>
          )}
        </section>

        <section className="panel mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">How to spot scams, fake agents, and bribe demands</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink">
            <li>Official Bangladesh government websites usually end in <span className="font-medium">.gov.bd</span>. Still check them here; lookalikes exist.</li>
            <li>Do not pay an agent who promises to skip the queue, &quot;fix&quot; a portal, or take cash outside a counter.</li>
            <li>Government offices do not ask for fees through personal bKash, Nagad, or Gmail accounts.</li>
            <li>If someone demands a bribe, record what was asked, where, and when, then file a complaint.</li>
          </ul>
        </section>

        <section className="panel mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Report a suspected scam</h2>
          <p className="mt-1 text-sm text-secondary">Reports go to the admin review queue. Approved items can be added to the watchlist.</p>
          <form action={reportAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Type
              <select className="field-input mt-1" name="kind" required defaultValue="DOMAIN">
                <option value="DOMAIN">Website or domain</option>
                <option value="EMAIL">Email</option>
                <option value="PHONE">Phone</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="field-label">
              Value
              <input className="field-input mt-1" name="value" required maxLength={300} placeholder="fake-passport-bd.com" />
            </label>
            <label className="field-label sm:col-span-2">
              What happened?
              <textarea className="field-input mt-1 h-auto py-2.5" name="description" rows={4} required minLength={20} maxLength={2000} />
            </label>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-start" type="submit" disabled={reporting}>
              {reporting ? "Sending…" : "Send report"}
            </button>
            {report?.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{report.error}</p>}
            {report?.savedAt && !report.error && <p className="text-sm text-verified sm:col-span-2" role="status">Report sent for admin review.</p>}
          </form>
          {myReports.length > 0 && (
            <ul className="mt-4 border-t border-line-item pt-3 text-sm">
              {myReports.map((item) => (
                <li key={item.id} className="border-b border-line-item py-2 last:border-0">
                  <span className="font-medium text-ink">{item.value}</span>
                  <span className="text-secondary"> · {item.status.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-6 text-sm text-secondary">
          Need to escalate?{" "}
          <Link href="/complaints/new" className="font-semibold text-primary underline underline-offset-4">
            File a formal complaint
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
