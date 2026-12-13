"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  previewEmailTemplateAction,
  resetEmailTemplateAction,
  restoreEmailTemplateAction,
  saveEmailTemplateAction,
  sendTestEmailTemplateAction,
} from "@/controllers/notification-admin";

type Version = {
  id: string;
  version: number;
  subject: string;
  bodyHtml: string;
  changedBy: string;
  changedAt: Date;
  note: string | null;
};

export function EmailTemplateEditorView({
  name,
  email,
  template,
  placeholders,
}: {
  name: string;
  email: string;
  template: {
    key: string;
    subject: string;
    bodyHtml: string;
    version: number;
    updateToken: string;
    versions: Version[];
  };
  placeholders: string[];
}) {
  const [subject, setSubject] = useState(template.subject);
  const [bodyHtml, setBodyHtml] = useState(template.bodyHtml);
  const [updateToken, setUpdateToken] = useState(template.updateToken);
  const [preview, setPreview] = useState<{ subject: string; html: string; text: string } | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  function applyWrite(
    result: { ok: true; subject: string; bodyHtml: string; updateToken: string } | { ok: false; error: string },
    success: string,
  ) {
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setSubject(result.subject);
    setBodyHtml(result.bodyHtml);
    setUpdateToken(result.updateToken);
    setPreview(null);
    setMessage(success);
  }

  function sampleVars() {
    const data = new FormData();
    data.set("key", template.key);
    data.set("subject", subject);
    data.set("bodyHtml", bodyHtml);
    for (const name of placeholders) data.set(`var_${name}`, name === "user_name" ? "Lucia" : `sample_${name}`);
    return data;
  }

  return (
    <div className="page-shell">
      <header className="border-b border-line-header bg-frame/85 px-4 py-3">
        <div className="mx-auto flex max-w-[1132px] items-center justify-between gap-3">
          <div>
            <p className="text-sm text-secondary">Signed in as <span data-person-name>{name}</span></p>
            <h1 className="text-xl font-bold text-heading">{template.key}</h1>
          </div>
          <Link href="/notifications/admin" className="btn btn-secondary btn-sm">
            Back
          </Link>
        </div>
      </header>

      <main className="page-main grid gap-6 lg:grid-cols-2">
        <section className="panel space-y-3 p-5">
          <p className="text-sm text-secondary">Allowed placeholders: {placeholders.map((p) => `{{${p}}}`).join(", ")}</p>
          <label className="field-label">
            Subject
            <input className="field-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label className="field-label">
            Body HTML
            <textarea className="field-input min-h-48" value={bodyHtml} onChange={(e) => setBodyHtml(e.target.value)} />
          </label>
          {message && (
            <p
              className={`text-sm ${
                /failed|error|reload|cannot|missing|unknown|empty/i.test(message) ||
                message.includes("placeholder")
                  ? "text-danger"
                  : "text-secondary"
              }`}
              role="status"
            >
              {message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setMessage("");
                  const data = new FormData();
                  data.set("key", template.key);
                  data.set("subject", subject);
                  data.set("bodyHtml", bodyHtml);
                  data.set("updateToken", updateToken);
                  applyWrite(await saveEmailTemplateAction(data), "Saved.");
                })
              }
            >
              Save
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const result = await previewEmailTemplateAction(sampleVars());
                  if (!result.ok) {
                    setMessage(result.error);
                    setPreview(null);
                    return;
                  }
                  setPreview({ subject: result.subject, html: result.html, text: result.text });
                  setMessage("");
                })
              }
            >
              Preview
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  try {
                    await sendTestEmailTemplateAction(sampleVars());
                    setMessage(`Test email sent to ${email}.`);
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : "Test send failed.");
                  }
                })
              }
            >
              Send test to me
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const data = new FormData();
                  data.set("key", template.key);
                  data.set("updateToken", updateToken);
                  applyWrite(await resetEmailTemplateAction(data), "Reset to default.");
                })
              }
            >
              Reset default
            </button>
          </div>
        </section>

        <section className="space-y-4">
          <div className="panel p-5">
            <h2 className="font-bold text-heading">Preview</h2>
            {preview ? (
              <>
                <p className="mt-2 text-sm font-semibold">{preview.subject}</p>
                <div className="prose mt-3 max-w-none text-sm" dangerouslySetInnerHTML={{ __html: preview.html }} />
                <pre className="mt-3 whitespace-pre-wrap text-xs text-secondary">{preview.text}</pre>
              </>
            ) : (
              <p className="mt-2 text-sm text-secondary">Run preview to see rendered sample data.</p>
            )}
          </div>

          <div className="panel p-5">
            <h2 className="font-bold text-heading">Version history</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {template.versions.map((version) => (
                <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-item py-2">
                  <span>
                    v{version.version} · {version.changedAt.toISOString().slice(0, 10)}
                    {version.note ? ` · ${version.note}` : ""}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const data = new FormData();
                        data.set("key", template.key);
                        data.set("version", String(version.version));
                        data.set("updateToken", updateToken);
                        applyWrite(await restoreEmailTemplateAction(data), `Restored v${version.version}.`);
                      })
                    }
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
