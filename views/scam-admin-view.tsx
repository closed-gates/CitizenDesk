"use client";
// VIEW: admin maintenance for official domains, contacts, watchlist, reports, grievance routing.
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import type { ScamManageData } from "@/controllers/scam";
import {
  addWatchlistAction,
  deleteOfficialContactAction,
  deleteOfficialDomainAction,
  removeWatchlistAction,
  reviewScamReportAction,
  saveGrievanceOfficeAction,
  saveOfficialContactAction,
  saveOfficialDomainAction,
} from "@/controllers/scam-actions";
import type { DraftState } from "@/controllers/types";
import { AppHeader } from "./app-header";

function isoDay(value: Date | string) {
  return new Date(value).toISOString().slice(0, 10);
}

function OfficialDomainEditor({
  domains,
  departments,
  services,
  action,
  pending,
  state,
}: {
  domains: ScamManageData["domains"];
  departments: ScamManageData["departments"];
  services: ScamManageData["services"];
  action: (payload: FormData) => void;
  pending: boolean;
  state: DraftState;
}) {
  const [editing, setEditing] = useState<(typeof domains)[number] | null>(null);

  useEffect(() => {
    if (state?.savedAt) setEditing(null);
  }, [state?.savedAt]);

  return (
    <section className="panel mt-8 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Official domains</h2>
      <form key={editing?.id ?? "new"} action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <label className="field-label">
          Domain
          <input
            className="field-input mt-1"
            name="domain"
            required
            placeholder="epassport.gov.bd"
            defaultValue={editing?.domain ?? ""}
          />
        </label>
        <label className="field-label">
          Department
          <select className="field-input mt-1" name="department" required defaultValue={editing?.department ?? ""}>
            <option value="" disabled>
              Choose…
            </option>
            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Linked service
          <select className="field-input mt-1" name="serviceSlug" defaultValue={editing?.serviceSlug ?? ""}>
            <option value="">None</option>
            {services.map((service) => (
              <option key={service.slug} value={service.slug}>
                {service.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Last verified
          <input
            className="field-input mt-1"
            type="date"
            name="lastVerifiedAt"
            required
            defaultValue={editing ? isoDay(editing.lastVerifiedAt) : ""}
          />
        </label>
        <label className="field-label sm:col-span-2">
          Notes
          <input className="field-input mt-1" name="notes" maxLength={500} defaultValue={editing?.notes ?? ""} />
        </label>
        <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
          <input
            type="checkbox"
            name="includesSubdomains"
            className="size-4 accent-selected"
            defaultChecked={editing?.includesSubdomains ?? false}
          />
          Include subdomains of this domain
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : editing ? "Save changes" : "Add domain"}
          </button>
          {editing && (
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
              Cancel
            </button>
          )}
        </div>
        {editing && (
          <p className="text-sm text-secondary sm:col-span-2">
            Editing {editing.domain}. Change the host, department, or whether its subdomains also verify.
          </p>
        )}
        {state?.error && (
          <p className="text-sm text-danger sm:col-span-2" role="alert">
            {state.error}
          </p>
        )}
      </form>
      <ul className="mt-4 divide-y divide-line-item">
        {domains.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div>
              <p className="font-medium text-ink">
                {row.domain}
                {row.includesSubdomains ? " · subdomains included" : ""}
              </p>
              <p className="text-secondary">
                {row.department} · verified {isoDay(row.lastVerifiedAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(row)}>
                Edit
              </button>
              <form action={deleteOfficialDomainAction}>
                <input type="hidden" name="id" value={row.id} />
                <button className="btn btn-secondary btn-sm" type="submit">
                  Remove
                </button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ScamAdminView({
  viewer,
  domains,
  contacts,
  watchlist,
  reports,
  grievance,
  departments,
  services,
  offices,
}: ScamManageData) {
  const [domainState, domainAction, domainPending] = useActionState<DraftState, FormData>(saveOfficialDomainAction, null);
  const [contactState, contactAction, contactPending] = useActionState<DraftState, FormData>(saveOfficialContactAction, null);
  const [watchState, watchAction, watchPending] = useActionState<DraftState, FormData>(addWatchlistAction, null);
  const [reportState, reportAction, reportPending] = useActionState<DraftState, FormData>(reviewScamReportAction, null);
  const [grievanceState, grievanceAction, grievancePending] = useActionState<DraftState, FormData>(saveGrievanceOfficeAction, null);

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/scam" />
      <main className="page-main">
        <Link href="/scam" className="text-sm font-semibold text-primary underline underline-offset-4">← Scam Shield</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Scam Shield management</h1>
        <p className="page-lead">Maintain the official domain list, contacts, watchlist, scam reports, and department grievance offices.</p>

        <OfficialDomainEditor
          domains={domains}
          departments={departments}
          services={services}
          action={domainAction}
          pending={domainPending}
          state={domainState}
        />

        <section className="panel mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Official contacts</h2>
          <form action={contactAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="field-label">Kind
              <select className="field-input mt-1" name="kind" defaultValue="EMAIL">
                <option value="EMAIL">Email</option>
                <option value="PHONE">Phone</option>
              </select>
            </label>
            <label className="field-label">Value<input className="field-input mt-1" name="value" required /></label>
            <label className="field-label">Department
              <select className="field-input mt-1" name="department" required defaultValue="">
                <option value="" disabled>Choose…</option>
                {departments.map((department) => <option key={department} value={department}>{department}</option>)}
              </select>
            </label>
            <label className="field-label">Last verified<input className="field-input mt-1" type="date" name="lastVerifiedAt" required /></label>
            <label className="field-label">Label<input className="field-input mt-1" name="label" /></label>
            <label className="field-label">Linked service
              <select className="field-input mt-1" name="serviceSlug" defaultValue="">
                <option value="">None</option>
                {services.map((service) => <option key={service.slug} value={service.slug}>{service.title}</option>)}
              </select>
            </label>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-start" disabled={contactPending}>{contactPending ? "Saving…" : "Add contact"}</button>
            {contactState?.error && <p className="text-sm text-danger sm:col-span-2" role="alert">{contactState.error}</p>}
          </form>
          <ul className="mt-4 divide-y divide-line-item">
            {contacts.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{row.kind}: {row.value}</p>
                  <p className="text-secondary">{row.department}{row.label ? ` · ${row.label}` : ""}</p>
                </div>
                <form action={deleteOfficialContactAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <button className="btn btn-secondary btn-sm" type="submit">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Scam watchlist</h2>
          <form action={watchAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="field-label">Kind
              <select className="field-input mt-1" name="kind" defaultValue="DOMAIN">
                <option value="DOMAIN">Domain</option>
                <option value="EMAIL">Email</option>
                <option value="PHONE">Phone</option>
              </select>
            </label>
            <label className="field-label">Value<input className="field-input mt-1" name="value" required /></label>
            <label className="field-label sm:col-span-2">Reason<textarea className="field-input mt-1 h-auto py-2.5" name="reason" rows={3} required minLength={10} maxLength={500} /></label>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-start" disabled={watchPending}>{watchPending ? "Saving…" : "Add to watchlist"}</button>
            {watchState?.error && <p className="text-sm text-danger sm:col-span-2" role="alert">{watchState.error}</p>}
          </form>
          <ul className="mt-4 divide-y divide-line-item">
            {watchlist.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{row.kind}: {row.value}</p>
                  <p className="text-secondary">{row.reason}</p>
                </div>
                <form action={removeWatchlistAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <button className="btn btn-secondary btn-sm" type="submit">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Scam reports waiting for review</h2>
          {reports.length === 0 ? <p className="mt-3 text-sm text-secondary">No pending reports.</p> : (
            <ul className="mt-3 space-y-4">
              {reports.map((report) => (
                <li key={report.id} className="rounded-xl border border-line-item p-4">
                  <p className="font-medium text-ink">{report.kind}: <span data-no-translate>{report.value}</span></p>
                  <p className="mt-1 text-sm text-secondary" data-no-translate>{report.description}</p>
                  <form action={reportAction} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                    <input type="hidden" name="id" value={report.id} />
                    <input className="field-input" name="watchlistReason" placeholder="Watchlist reason if approving" defaultValue={report.description.slice(0, 500)} />
                    <button className="btn btn-secondary btn-sm" name="decision" value="reject" disabled={reportPending}>Reject</button>
                    <button className="btn btn-primary btn-sm" name="decision" value="approve" disabled={reportPending}>Approve to watchlist</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {reportState?.error && <p className="mt-3 text-sm text-danger" role="alert">{reportState.error}</p>}
        </section>

        <section className="panel mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Department grievance offices</h2>
          <p className="mt-1 text-sm text-secondary">Used when a complaint has no selected office. Fake-website, agent, and staff-misconduct complaints still go to Admin.</p>
          <form action={grievanceAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="field-label">Department
              <select className="field-input mt-1" name="department" required defaultValue="">
                <option value="" disabled>Choose…</option>
                {departments.map((department) => <option key={department} value={department}>{department}</option>)}
              </select>
            </label>
            <label className="field-label">Office
              <select className="field-input mt-1" name="officeId" defaultValue="">
                <option value="">Clear mapping</option>
                {offices.map((office) => <option key={office.id} value={office.id}>{office.name} · {office.department}</option>)}
              </select>
            </label>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-start" disabled={grievancePending}>{grievancePending ? "Saving…" : "Save mapping"}</button>
            {grievanceState?.error && <p className="text-sm text-danger sm:col-span-2" role="alert">{grievanceState.error}</p>}
          </form>
          <ul className="mt-4 text-sm">
            {grievance.map((row) => {
              const office = offices.find((item) => item.id === row.officeId);
              return <li key={row.department} className="border-b border-line-item py-2">{row.department} → {office?.name ?? row.officeId}</li>;
            })}
          </ul>
        </section>
      </main>
    </div>
  );
}
