"use client";
// VIEW: one complaint with letter preview and status controls.
import Link from "next/link";
import { useActionState, useState } from "react";
import { changeComplaintStatusAction, updateLetterAction } from "@/controllers/complaint-actions";
import type { ComplaintDetailData } from "@/controllers/complaints";
import type { DraftState } from "@/controllers/types";
import type { ComplaintStatus } from "@/models/scam-rules";
import { AppHeader } from "./app-header";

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

export function ComplaintDetailView({ viewer, complaint }: ComplaintDetailData) {
  const [language, setLanguage] = useState<"en" | "bn">("en");
  const [letterState, letterAction, letterPending] = useActionState<DraftState, FormData>(updateLetterAction, null);
  const [statusState, statusAction, statusPending] = useActionState<DraftState, FormData>(changeComplaintStatusAction, null);

  const staffNext: ComplaintStatus[] =
    complaint.status === "SUBMITTED"
      ? ["UNDER_REVIEW"]
      : complaint.status === "UNDER_REVIEW"
        ? ["INFO_REQUESTED", "RESOLVED", "REJECTED"]
        : complaint.status === "INFO_REQUESTED"
          ? ["UNDER_REVIEW", "RESOLVED", "REJECTED"]
          : [];

  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/complaints" />
      <main className="page-main">
        <Link href="/complaints" className="text-sm font-semibold text-primary underline underline-offset-4">← Complaints</Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{complaint.reference}</h1>
          <span className="rounded-full bg-frame px-3 py-1 text-sm font-medium text-ink">{complaint.statusLabel}</span>
        </div>
        <p className="page-lead">{complaint.categoryLabel}. Incident on {complaint.incidentOn}.</p>

        <dl className="panel mt-6 grid gap-3 p-5 text-sm sm:grid-cols-2">
          <div><dt className="text-secondary">Citizen</dt><dd className="font-semibold text-ink" data-no-translate>{complaint.citizen.name}</dd></div>
          <div><dt className="text-secondary">Contact</dt><dd className="font-semibold text-ink" data-no-translate>{complaint.citizen.email} · {complaint.citizen.phone}</dd></div>
          <div><dt className="text-secondary">Service</dt><dd className="font-semibold text-ink">{complaint.serviceName ?? "—"}</dd></div>
          <div><dt className="text-secondary">Office</dt><dd className="font-semibold text-ink">{complaint.office?.name ?? "—"}</dd></div>
          <div><dt className="text-secondary">Routed to</dt><dd className="font-semibold text-ink">{complaint.route === "ADMIN" ? "Admin queue" : complaint.routedOffice?.name ?? "—"}</dd></div>
          <div><dt className="text-secondary">Filed</dt><dd className="font-semibold text-ink">{formatDate(complaint.createdAt)}</dd></div>
        </dl>

        <section className="panel mt-4 p-5">
          <h2 className="text-lg font-semibold">Description</h2>
          <p className="mt-2 whitespace-pre-line text-ink" data-no-translate>{complaint.description}</p>
          {complaint.amountCents !== null && (
            <p className="mt-3 text-sm text-secondary">Amount recorded: BDT {(complaint.amountCents / 100).toLocaleString("en-BD")}</p>
          )}
          {complaint.statusNote && <p className="mt-3 text-sm text-secondary"><span>Latest note: </span><span data-no-translate>{complaint.statusNote}</span></p>}
        </section>

        {complaint.evidence.length > 0 && (
          <section className="panel mt-4 p-5">
            <h2 className="text-lg font-semibold">Evidence</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {complaint.evidence.map((item) => (
                <li key={item.id}>
                  {item.href ? (
                    <a href={item.href} target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-4">
                      {item.kind === "LINK" ? item.url : item.fileName}
                    </a>
                  ) : (
                    <span>{item.fileName ?? item.url}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="panel mt-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Formal letter</h2>
            <div className="flex gap-2">
              <button type="button" className={`btn btn-sm ${language === "en" ? "btn-primary" : "btn-secondary"}`} onClick={() => setLanguage("en")}>English</button>
              <button type="button" className={`btn btn-sm ${language === "bn" ? "btn-primary" : "btn-secondary"}`} onClick={() => setLanguage("bn")}>Bangla</button>
              <Link href={`/complaints/${complaint.id}/letter`} className="btn btn-secondary btn-sm">Print or save PDF</Link>
            </div>
          </div>
          {complaint.canCitizenAct && (complaint.status === "SUBMITTED" || complaint.status === "INFO_REQUESTED") ? (
            <form action={letterAction} className="mt-4 grid gap-3">
              <input type="hidden" name="id" value={complaint.id} />
              <label className="field-label">
                English letter
                <textarea className="field-input mt-1 h-auto py-2.5 font-mono text-sm" name="letterEn" rows={12} defaultValue={complaint.letterEn} required />
              </label>
              <label className="field-label">
                Bangla letter
                <textarea className="field-input mt-1 h-auto py-2.5 font-mono text-sm" name="letterBn" rows={12} defaultValue={complaint.letterBn} required />
              </label>
              <button className="btn btn-primary justify-self-start" disabled={letterPending}>{letterPending ? "Saving…" : "Save letter"}</button>
              {letterState?.error && <p className="text-sm text-danger" role="alert">{letterState.error}</p>}
              {letterState?.savedAt && !letterState.error && <p className="text-sm text-verified" role="status">Letter saved.</p>}
            </form>
          ) : (
            <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-xl bg-frame p-4 text-sm text-ink">
              <span data-no-translate>{language === "en" ? complaint.letterEn : complaint.letterBn}</span>
            </pre>
          )}
        </section>

        {(complaint.canStaffAct || complaint.canCitizenAct) && (
          <section className="panel mt-4 p-5">
            <h2 className="text-lg font-semibold">Update status</h2>
            <form action={statusAction} className="mt-4 grid gap-3">
              <input type="hidden" name="id" value={complaint.id} />
              <label className="field-label">
                New status
                <select className="field-input mt-1" name="status" required defaultValue="">
                  <option value="" disabled>Choose…</option>
                  {complaint.canCitizenAct && (complaint.status === "SUBMITTED" || complaint.status === "INFO_REQUESTED") && (
                    <option value="WITHDRAWN">Withdrawn</option>
                  )}
                  {complaint.canStaffAct && staffNext.map((status) => (
                    <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Note to the citizen
                <textarea className="field-input mt-1 h-auto py-2.5" name="note" rows={3} maxLength={1000} />
              </label>
              <button className="btn btn-primary justify-self-start" disabled={statusPending}>{statusPending ? "Saving…" : "Save status"}</button>
              {statusState?.error && <p className="text-sm text-danger" role="alert">{statusState.error}</p>}
            </form>
          </section>
        )}

        <section className="mt-6">
          <h2 className="text-lg font-semibold">History</h2>
          <ul className="mt-2 space-y-2 text-sm text-secondary">
            {complaint.events.map((event) => (
              <li key={event.id}>
                {formatDate(event.createdAt)} · {event.fromStatus ? `${STATUS_LABELS[event.fromStatus]} → ` : ""}
                {STATUS_LABELS[event.toStatus]}
                {event.note ? <> · <span data-no-translate>{event.note}</span></> : ""}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
