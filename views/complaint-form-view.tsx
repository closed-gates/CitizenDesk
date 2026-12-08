"use client";
// VIEW: citizen files a complaint with optional evidence.
import Link from "next/link";
import { useActionState } from "react";
import { fileComplaintAction } from "@/controllers/complaint-actions";
import type { ComplaintCreateData } from "@/controllers/complaints";
import type { DraftState } from "@/controllers/types";
import type { ComplaintCategory } from "@/models/scam-rules";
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

const categories = Object.keys(CATEGORY_LABELS) as ComplaintCategory[];

export function ComplaintFormView({ viewer, services, offices }: ComplaintCreateData) {
  const [state, action, pending] = useActionState<DraftState, FormData>(fileComplaintAction, null);

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/complaints" />
      <main className="page-main">
        <Link href="/complaints" className="text-sm font-semibold text-primary underline underline-offset-4">← Complaints</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">File a complaint</h1>
        <p className="page-lead">CitizenDesk generates a formal letter and routes it to the correct grievance office.</p>

        <form action={action} className="panel mt-8 grid gap-4 p-5 sm:p-6">
          <label className="field-label">
            Category
            <select className="field-input mt-1" name="category" required defaultValue="">
              <option value="" disabled>Choose…</option>
              {categories.map((category) => (
                <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Related service
            <select className="field-input mt-1" name="serviceSlug" defaultValue="">
              <option value="">None</option>
              {services.map((service) => (
                <option key={service.slug} value={service.slug}>{service.title}</option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Related office
            <select className="field-input mt-1" name="officeId" defaultValue="">
              <option value="">None</option>
              {offices.map((office) => (
                <option key={office.id} value={office.id}>{office.name} · {office.department}</option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Incident date
            <input className="field-input mt-1 w-auto" type="date" name="incidentOn" required />
          </label>
          <label className="field-label">
            What happened?
            <textarea className="field-input mt-1 h-auto py-2.5" name="description" rows={6} required minLength={30} maxLength={4000} />
          </label>
          <label className="field-label">
            Amount involved in taka (optional)
            <input className="field-input mt-1 w-auto" name="amount" inputMode="decimal" placeholder="5000" />
          </label>
          <label className="field-label">
            Evidence links (one http(s) URL per line, optional)
            <textarea className="field-input mt-1 h-auto py-2.5" name="evidenceLinks" rows={3} placeholder="https://…" />
          </label>
          <label className="field-label">
            Evidence files (PDF, JPG or PNG, up to 5 MB each, max 3)
            <input className="mt-1 block w-full text-sm" type="file" name="files" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="anonymous" className="size-4 accent-selected" />
            Hide my identity from the receiving office (admins can still see it)
          </label>
          <button className="btn btn-primary justify-self-start" type="submit" disabled={pending}>
            {pending ? "Submitting…" : "Submit complaint"}
          </button>
          {state?.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
        </form>
      </main>
    </div>
  );
}
