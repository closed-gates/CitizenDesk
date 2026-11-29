"use client";
// VIEW: the documents step of an application. Lists the documents the current answers need (the
// same list the checklist gives), with an upload per document. Read-only for submitted
// applications and for reviewers, who open each file through a short-lived link.

import { startTransition, useActionState, useState } from "react";
import { removeDocumentAction, uploadDocumentAction } from "@/controllers/form-actions";
import type { DraftState } from "@/controllers/types";
import type { DocumentRule, DraftValues } from "@/models/application-form";
import type { UploadedDocument } from "@/models/application-document";

// Display only: the server decides with applicableDocuments() when the form is submitted.
const applies = (document: DocumentRule, values: DraftValues) =>
  !document.when || Object.entries(document.when).every(([key, allowed]) => allowed.includes(values[key]));

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function DocumentUploads({
  formSlug,
  documents,
  values,
  uploads,
  editable,
}: {
  formSlug: string;
  documents: DocumentRule[];
  values: DraftValues;
  uploads: UploadedDocument[];
  editable: boolean;
}) {
  const needed = documents.filter((document) => applies(document, values));
  const missing = needed.filter((d) => d.required && !uploads.some((u) => u.documentKey === d.key)).length;

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="documents-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="documents-heading" className="text-lg font-semibold">
          Documents
        </h2>
        {editable && (
          <p className={`text-sm ${missing ? "text-danger" : "text-verified"}`}>
            {missing === 0
              ? "Every required document is uploaded"
              : `${missing} required ${missing === 1 ? "document" : "documents"} still to upload`}
          </p>
        )}
      </div>
      <p className="mt-1 text-sm text-secondary">
        {editable
          ? "Upload a clear scan or photo of each one: PDF, JPG or PNG, up to 5 MB. The list changes with your answers above."
          : "The documents the citizen uploaded. Links open the file and stop working after 10 minutes; reload the page for new ones."}
      </p>
      <ul className="mt-4">
        {needed.map((document) => (
          <DocumentRow
            key={document.key}
            formSlug={formSlug}
            document={document}
            upload={uploads.find((u) => u.documentKey === document.key)}
            editable={editable}
          />
        ))}
      </ul>
    </section>
  );
}

function DocumentRow({
  formSlug,
  document,
  upload,
  editable,
}: {
  formSlug: string;
  document: DocumentRule;
  upload?: UploadedDocument;
  editable: boolean;
}) {
  const [uploadState, uploadAction, uploading] = useActionState<DraftState, FormData>(uploadDocumentAction, null);
  const [removeState, removeAction, removing] = useActionState<DraftState, FormData>(removeDocumentAction, null);
  const [tooBig, setTooBig] = useState(false);
  const error = tooBig
    ? "Files can be at most 5 MB. Scan at a lower resolution."
    : uploadState?.error || removeState?.error;
  const inputId = `upload-${document.key}`;

  function send(action: (data: FormData) => void) {
    return (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      // Larger requests are cut off before the server's own check (models/upload.ts) can explain why.
      const file = data.get("file");
      setTooBig(file instanceof File && file.size > 5 * 1024 * 1024);
      if (file instanceof File && file.size > 5 * 1024 * 1024) return;
      startTransition(() => action(data));
      event.currentTarget.reset();
    };
  }

  return (
    <li className="border-b border-line-item py-4 first:pt-0 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {document.name}
            {document.required ? (
              <span className="text-danger" aria-hidden="true">
                {" "}
                *
              </span>
            ) : (
              <span className="font-normal text-secondary"> (optional)</span>
            )}
            {document.required && <span className="sr-only"> (required)</span>}
          </p>
          <p className="text-sm text-secondary">{document.detail}</p>
        </div>
        {upload ? (
          <a
            href={upload.url}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-primary underline underline-offset-4"
          >
            View {upload.fileName} ({formatSize(upload.size)})
          </a>
        ) : (
          <span className={`text-sm ${document.required ? "text-danger" : "text-secondary"}`}>Not uploaded</span>
        )}
      </div>

      {editable && (
        <div className="mt-3 flex flex-wrap items-center gap-2.5 print:hidden">
          <form onSubmit={send(uploadAction)} className="flex flex-wrap items-center gap-2.5">
            <input type="hidden" name="form" value={formSlug} />
            <input type="hidden" name="document" value={document.key} />
            <label htmlFor={inputId} className="sr-only">
              {upload ? `Replace ${document.name}` : `File for ${document.name}`}
            </label>
            <input
              id={inputId}
              name="file"
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="max-w-full text-sm text-item file:mr-3 file:rounded-lg file:border file:border-line-choice file:bg-frame file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-label"
            />
            <button type="submit" disabled={uploading || removing} className="btn btn-secondary btn-sm">
              {uploading ? "Uploading…" : upload ? "Replace" : "Upload"}
            </button>
          </form>
          {upload && (
            <form onSubmit={send(removeAction)}>
              <input type="hidden" name="form" value={formSlug} />
              <input type="hidden" name="document" value={document.key} />
              <button type="submit" disabled={uploading || removing} className="btn btn-secondary btn-sm">
                {removing ? "Removing…" : "Remove"}
              </button>
            </form>
          )}
        </div>
      )}
      <p role="alert" className={error ? "mt-2 text-sm font-medium text-danger" : "sr-only"}>
        {error}
      </p>
    </li>
  );
}
