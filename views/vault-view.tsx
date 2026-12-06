"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import { AppHeader } from "@/views/app-header";
import { deleteVaultDocument, saveVaultDocument, type VaultActionState } from "@/controllers/vault-actions";
import type { VaultDocumentView } from "@/models/vault";
import { decryptFile, encryptFile } from "./vault-crypto";

type VaultType = { formSlug: string; formTitle: string; key: string; name: string };
type VaultFile = VaultDocumentView;

const MAX = 5 * 1024 * 1024;
export function VaultView({ name, types, documents }: { name: string; types: VaultType[]; documents: VaultFile[] }) {
  const sortedTypes = useMemo(() => [...types].sort((a, b) => a.formTitle.localeCompare(b.formTitle) || a.name.localeCompare(b.name)), [types]);
  const groups = useMemo(() => {
    const result = new Map<string, VaultType[]>();
    for (const item of sortedTypes) result.set(item.formTitle, [...(result.get(item.formTitle) ?? []), item]);
    return result;
  }, [sortedTypes]);
  const [type, setType] = useState("");
  const [state, action, pending] = useActionState<VaultActionState, FormData>(saveVaultDocument, null);
  const [message, setMessage] = useState("");
  const labels = useMemo(() => new Map(sortedTypes.map(item => [`${item.formSlug}:${item.key}`, item])), [sortedTypes]);
  const selectedType = type || (sortedTypes[0] ? `${sortedTypes[0].formSlug}:${sortedTypes[0].key}` : "");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const file = (new FormData(form)).get("file");
    if (!(file instanceof File) || !file.size) return setMessage("Choose a file to encrypt and upload.");
    if (file.size > MAX) return setMessage("Files can be at most 5 MB.");
    const selected = labels.get(selectedType);
    if (!selected) return setMessage("Choose a document type from a current form.");
    try {
      const { ciphertext, rawKey, salt, iv } = await encryptFile(file);
      const data = new FormData();
      data.set("form", selected.formSlug); data.set("document", selected.key);
      data.set("ciphertext", new File([ciphertext], "encrypted.bin", { type: "application/octet-stream" }));
      data.set("salt", salt); data.set("iv", iv);
      data.set("vaultKey", rawKey);
      data.set("fileName", file.name); data.set("contentType", file.type || "application/octet-stream"); data.set("size", String(file.size));
      startTransition(() => action(data));
      form.reset();
    } catch {
      setMessage("Encryption failed in this browser. Try a recent browser and upload again.");
    }
  }

  async function openFile(file: VaultFile) {
    setMessage("");
    try {
      const clear = await decryptFile(file);
      const url = URL.createObjectURL(clear);
      const link = document.createElement("a"); link.href = url; link.download = file.fileName; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setMessage("Could not open this document. Try again while signed in.");
    }
  }

  return <div className="page-shell">
    <AppHeader name={name} role="CITIZEN" current="/vault" />
    <main className="page-main">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Your document vault</h1>
        <p className="page-lead">Keep reusable copies of documents listed on CitizenDesk forms. Files are encrypted on this device before they reach Neon Storage.</p>
      </div>
      <section className="panel mt-7 p-5 sm:p-6" aria-labelledby="vault-upload-heading">
        <h2 id="vault-upload-heading" className="text-lg font-semibold">Add or replace a document</h2>
        <p className="mt-1 text-sm text-secondary">Files are encrypted before upload. A wrapped encryption key is stored with your account so you can open documents on any signed-in device. Admin recovery is restricted and audited.</p>
        {types.length ? <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><label className="field-label" htmlFor="document-type">Document type</label>
            <select id="document-type" value={selectedType} onChange={event => setType(event.target.value)} className="field-input">
              {[...groups].map(([formTitle, formTypes]) => <optgroup key={formTitle} label={formTitle}>
                {formTypes.map(item => <option key={`${item.formSlug}:${item.key}`} value={`${item.formSlug}:${item.key}`}>{item.name}</option>)}
              </optgroup>)}
            </select></div>
          <div className="sm:col-span-2"><label className="field-label" htmlFor="vault-file">File to encrypt</label>
            <input id="vault-file" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="mt-2 max-w-full text-sm text-item file:mr-3 file:rounded-lg file:border file:border-line-choice file:bg-frame file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-label" required />
            <p className="field-hint">PDF, JPG or PNG, up to 5 MB. Saving this type again replaces its previous file.</p></div>
          <button type="submit" disabled={pending} className="btn btn-primary sm:col-span-2 sm:justify-self-start">{pending ? "Encrypting and saving…" : "Encrypt and save"}</button>
        </form> : <p className="mt-4 text-sm text-secondary">No published forms currently list documents to store.</p>}
        {(message || state?.error) && <p className="mt-3 text-sm font-medium text-danger" role="alert">{message || state?.error}</p>}
        {state?.savedAt && <p className="mt-3 text-sm text-verified" role="status">Encrypted document saved.</p>}
      </section>
      <section className="mt-8" aria-labelledby="vault-files-heading">
        <div className="flex items-baseline justify-between gap-3"><h2 id="vault-files-heading" className="text-xl font-semibold">Saved documents</h2><span className="text-sm text-secondary">{documents.length}</span></div>
        {documents.length ? <ul className="mt-3 divide-y divide-line-divider border-y border-line-divider">
          {documents.map(file => {
            const item = labels.get(`${file.formSlug}:${file.documentKey}`);
            return <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0"><p className="font-medium text-ink">{item?.name ?? file.fileName}</p><p className="text-sm text-secondary">{item?.formTitle ?? file.formSlug} · {file.fileName} · {new Date(file.uploadedAt).toLocaleDateString()}</p></div>
              <div className="flex gap-2"><button type="button" onClick={() => openFile(file)} className="btn btn-secondary btn-sm">Decrypt and download</button>
                <form action={deleteVaultDocument}><input type="hidden" name="form" value={file.formSlug}/><input type="hidden" name="document" value={file.documentKey}/><button type="submit" className="btn btn-secondary btn-sm">Delete</button></form></div>
            </li>;
          })}
        </ul> : <p className="mt-3 text-sm text-secondary">Your encrypted files will appear here. Choose a document type above to add one.</p>}
      </section>
    </main>
  </div>;
}
