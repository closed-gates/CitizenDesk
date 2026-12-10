"use client";

import { useState } from "react";
import { restoreVaultDocumentForCitizen } from "@/controllers/vault-actions";
import type { VaultRecoveryPageData } from "@/controllers/vault";
import { AppHeader } from "./app-header";

const formatDate = (date: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(date));

export function VaultRecoveryView({ name, documents }: VaultRecoveryPageData) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [restored, setRestored] = useState<string[]>([]);

  async function restore(file: VaultRecoveryPageData["documents"][number]) {
    setMessage("");
    if (reason.trim().length < 10) return setMessage("Enter a recovery reason of at least 10 characters.");
    setBusy(file.id);
    try {
      const result = await restoreVaultDocumentForCitizen({
        citizenId: file.userId, formSlug: file.formSlug, documentKey: file.documentKey, reason,
      });
      if ("error" in result) setMessage(result.error ?? "The document could not be restored.");
      else {
        setRestored(current => [...current, file.id]);
        setMessage(`${file.documentName} was restored to ${file.citizen.name}’s vault.`);
      }
    } catch {
      setMessage("The document could not be restored. Reload and try again.");
    } finally {
      setBusy("");
    }
  }

  const available = documents.filter(file => !restored.includes(file.id));
  return <div className="page-shell">
    <AppHeader name={name} role="ADMIN" current="/vault/recovery" />
    <main className="page-main">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Vault recovery</h1>
      <p className="page-lead">Restore a citizen’s deleted encrypted document to their vault. The file and its decryption key are never shown or sent to admins. Each recovery is recorded with your name, the citizen, document type, and reason.</p>
      <div className="panel mt-6 max-w-2xl p-5">
        <label htmlFor="recovery-reason" className="field-label">Reason for recovery</label>
        <textarea id="recovery-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={500} rows={3} className="field-input h-auto py-2.5" placeholder="Describe why this document needs to be restored" />
        {message && <p role="status" aria-live="polite" className="mt-2 text-sm font-medium text-secondary">{message}</p>}
      </div>
      <section className="mt-8" aria-labelledby="recovery-files">
        <h2 id="recovery-files" className="text-xl font-semibold">Deleted vault documents</h2>
        {available.length ? <ul className="mt-3 divide-y divide-line-divider border-y border-line-divider">
          {available.map(file => <li key={file.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="font-medium text-ink" data-no-translate>{file.documentName} · {file.citizen.name}</p>
              <p className="break-all text-sm text-secondary" data-no-translate>{file.citizen.email} · {file.fileName} · deleted {formatDate(file.deletedAt!)}</p>
              {!file.recoverable && <p className="mt-1 text-sm text-danger">This file has no usable recovery key.</p>}
            </div>
            <button type="button" onClick={() => void restore(file)} disabled={!file.recoverable || busy === file.id || reason.trim().length < 10} className="btn btn-secondary btn-sm">
              {busy === file.id ? "Restoring…" : "Restore to citizen’s vault"}
            </button>
          </li>)}</ul> : <p className="mt-3 text-sm text-secondary">There are no deleted vault documents to restore.</p>}
      </section>
    </main>
  </div>;
}
