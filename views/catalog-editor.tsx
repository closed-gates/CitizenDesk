"use client";

import { startTransition, useActionState, useState } from "react";
import { changeService } from "@/controllers/catalog-actions";
import type { CatalogPage } from "@/controllers/catalog";
import type { CatalogEntry } from "@/models/catalog-rules";
import type { Field, Section, DocumentRule } from "@/models/application-form";

type Props = Pick<CatalogPage, "entry" | "categories" | "departments">;
const blankField: Field = { key: "", label: "", type: "text", required: true };
const blankSection: Section = { title: "", fields: [blankField] };
const blankDocument: DocumentRule = { key: "", name: "", detail: "", required: true };

function Input({ label, name, value = "", type = "text", required = true, locked = false }: {
  label: string; name: string; value?: string; type?: string; required?: boolean; locked?: boolean;
}) {
  return <label className="field-label">{label}<input className="field-input" name={name} defaultValue={value} type={type} required={required} readOnly={locked} /></label>;
}

function Area({ label, name, value, required = false }: { label: string; name: string; value?: string; required?: boolean }) {
  return <label className="field-label">{label}<textarea className="field-input min-h-24 py-2.5" name={name} defaultValue={value} required={required} /></label>;
}

function SourceFields({ prefix, source }: { prefix: string; source?: CatalogEntry["definition"]["documentsSource"] }) {
  return <div className="grid gap-5 sm:grid-cols-2">
    <Input label="Source name" name={prefix + "Label"} value={source?.label} />
    <Input label="Source URL" name={prefix + "Url"} value={source?.url} type="url" />
    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink sm:col-span-2">
      <input type="checkbox" name={prefix + "Official"} defaultChecked={source?.official ?? true} className="size-4 accent-selected" />
      <span>Official agency source</span>
    </label>
  </div>;
}

export function CatalogEditor({ entry, categories, departments }: Props) {
  const definition = entry?.definition;
  // Stable client-only IDs preserve unsaved inputs when a preceding field is removed.
  const [sections, setSections] = useState(() => (definition?.sections ?? [blankSection]).map((section, i) => ({
    ...section, id: String(i), fields: section.fields.map((field, j) => ({ ...field, id: String(j) })),
  })));
  const [docs, setDocs] = useState(() => (definition?.documents ?? []).map((doc, i) => ({ ...doc, id: String(i) })));
  const [error, action, pending] = useActionState(changeService, "");
  const [localError, setLocalError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    if (data.get("intent") === "delete") {
      if (!window.confirm("Remove this service, its form and checklist from the catalog? Existing applications will be kept.")) return;
    } else {
      const get = (key: string) => String(data.get(key) ?? "").trim();
      const rule = (key: string) => get(key) ? JSON.parse(get(key)) : undefined;
      const source = (key: string) => ({ label: get(key + "Label"), url: get(key + "Url"), official: data.has(key + "Official") });
      try {
        const form = {
          agencyLookup: data.has("agencyLookup"), title: get("title"), summary: get("formSummary"), source: { ...source("formSource"), checkedOn: get("checkedOn") },
          documentsSource: source("docSource"),
          sections: sections.map(s => ({
            title: get(s.id + "-title"), note: get(s.id + "-note") || undefined, showWhen: rule(s.id + "-when"),
            fields: s.fields.map(f => {
              const id = s.id + "-" + f.id, type = get(id + "-type");
              return { key: get(id + "-key"), label: get(id + "-label"), type, required: data.has(id + "-required"),
                options: type === "select" ? get(id + "-options").split("\n").map(v => v.trim()).filter(Boolean) : undefined,
                hint: get(id + "-hint") || undefined, showWhen: rule(id + "-when") };
            }),
          })),
          documents: docs.map(d => {
            const id = "doc-" + d.id;
            return { key: get(id + "-key"), name: get(id + "-name"), detail: get(id + "-detail"),
              required: data.has(id + "-required"), when: rule(id + "-when") };
          }),
        };
        const sourceLinks = get("links").split("\n").filter(Boolean).map(line => {
          const split = line.indexOf("|");
          if (split < 1) throw Error("Enter one source per line as Name | URL.");
          return { label: line.slice(0, split).trim(), url: line.slice(split + 1).trim() };
        });
        data.set("entry", JSON.stringify({ ...Object.fromEntries(data), verifiedAt: get("verifiedAt") || null, sourceLinks, definition: form }));
      } catch (e) {
        setLocalError(e instanceof SyntaxError ? 'Enter rules as JSON, for example {"reason":["Renewal"]}, or leave them blank.' : String(e));
        return;
      }
    }
    setLocalError("");
    startTransition(() => action(data));
  }
  return <form method="post" onSubmit={submit} className="mt-8 max-w-4xl space-y-8">
    <section className="panel space-y-5 p-6 sm:p-7">
      <h2 className="text-lg font-semibold text-heading">Service listing</h2>
      <div className="grid gap-5">
        <Input label="Service name" name="name" value={entry?.name} />
        <Input label="URL slug" name="slug" value={entry?.slug} locked={!!entry} />
        <Area label="About this service" name="summary" value={entry?.summary} required />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="field-label">Category<select className="field-input" name="category" defaultValue={entry?.category}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <Input label="Issuing agency" name="agency" value={entry?.agency} />
        <label className="field-label">Reviewing employee department<select className="field-input" name="department" defaultValue={entry?.department}>{departments.map(d => <option key={d}>{d}</option>)}</select></label>
        <Input label="Official service URL" name="sourceUrl" type="url" value={entry?.sourceUrl} />
        <Input label="Listing verified on (optional)" name="verifiedAt" type="date" required={false} value={entry?.verifiedAt ?? ""} />
      </div>
      <Area label="Additional sources (one Name | URL per line)" name="links" value={entry?.sourceLinks.map(l => l.label + " | " + l.url).join("\n")} />
    </section>

    <section className="panel space-y-5 p-6 sm:p-7">
      <h2 className="text-lg font-semibold text-heading">Application form</h2>
      <Input label="Form title" name="title" value={definition?.title} />
      <Area label="Instructions for the applicant" name="formSummary" value={definition?.summary} required />
      <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
        <input type="checkbox" name="agencyLookup" defaultChecked={definition?.agencyLookup} className="size-4 accent-selected" />
        <span>Citizens retrieve the result directly on the agency website</span>
      </label>
      <SourceFields prefix="formSource" source={definition?.source} />
      <div className="sm:max-w-xs">
        <Input label="Form source checked on" name="checkedOn" value={definition?.source.checkedOn} type="date" />
      </div>
    </section>

    {sections.map((s, i) => <section key={s.id} className="panel space-y-5 p-6 sm:p-7">
      <h2 className="text-lg font-semibold text-heading">Section {i + 1}</h2>
      <Input label="Section title" name={s.id + "-title"} value={s.title} />
      <details className="rounded-xl border border-line-item bg-frame/40 px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-label">Section instructions and visibility</summary>
        <div className="mt-4 space-y-4">
          <Area label="Instructions" name={s.id + "-note"} value={s.note} />
          <Area label="Show when (JSON rule, optional)" name={s.id + "-when"} value={JSON.stringify(s.showWhen)} />
        </div>
      </details>
      {s.fields.map(f => {
        const id = s.id + "-" + f.id;
        return <div key={f.id} className="grid gap-5 border-t border-line-item pt-5 sm:grid-cols-2">
          <Input label="Question" name={id + "-label"} value={f.label} />
          <Input label="Stable field key" name={id + "-key"} value={f.key} />
          <label className="field-label">Answer type<select className="field-input" name={id + "-type"} defaultValue={f.type}>{["text","textarea","select","date","email","tel"].map(t => <option key={t}>{t}</option>)}</select></label>
          <div className="flex items-end pb-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <input type="checkbox" name={id + "-required"} defaultChecked={f.required} className="size-4 accent-selected" />
              <span>Required answer</span>
            </label>
          </div>
          <details className="rounded-xl border border-line-item bg-frame/40 px-4 py-3 sm:col-span-2">
            <summary className="cursor-pointer text-sm font-medium text-label">Choices, hint and visibility</summary>
            <div className="mt-4 space-y-4">
              <Area label="Select choices (one per line)" name={id + "-options"} value={f.options?.join("\n")} />
              <Input label="Hint (optional)" name={id + "-hint"} required={false} value={f.hint} />
              <Area label="Show when (JSON rule, optional)" name={id + "-when"} value={JSON.stringify(f.showWhen)} />
            </div>
          </details>
          <div className="sm:col-span-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSections(sections.map(section => section !== s ? section : { ...s, fields: s.fields.filter(field => field !== f) }))}>Remove question</button>
          </div>
        </div>;
      })}
      <div className="flex flex-wrap gap-3 border-t border-line-item pt-4">
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => setSections(sections.map(section => section !== s ? section : { ...s, fields: [...s.fields, { ...blankField, id: crypto.randomUUID() }] }))}>Add question</button>
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => setSections(sections.filter(section => section !== s))}>Remove section</button>
      </div>
    </section>)}

    <div>
      <button type="button" className="btn btn-secondary" onClick={() => setSections([...sections, { title: "", id: crypto.randomUUID(), fields: [{ ...blankField, id: "0" }] }])}>Add section</button>
    </div>

    <section className="panel space-y-5 p-6 sm:p-7">
      <h2 className="text-lg font-semibold text-heading">Checklist and upload requirements</h2>
      <SourceFields prefix="docSource" source={definition?.documentsSource} />
      {docs.map(d => {
        const id = "doc-" + d.id;
        return <div key={id} className="grid gap-5 border-t border-line-item pt-5 sm:grid-cols-2">
          <Input label="Document name" name={id + "-name"} value={d.name} />
          <Input label="Stable document key" name={id + "-key"} value={d.key} />
          <Area label="What to provide" name={id + "-detail"} value={d.detail} />
          <Area label={'Required for answers matching (e.g. {"reason":["Renewal"]})'} name={id + "-when"} value={JSON.stringify(d.when)} />
          <div className="flex items-center justify-between gap-4 sm:col-span-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <input type="checkbox" name={id + "-required"} defaultChecked={d.required} className="size-4 accent-selected" />
              <span>Required upload</span>
            </label>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDocs(docs.filter(doc => doc !== d))}>Remove document</button>
          </div>
        </div>;
      })}
      <div className="border-t border-line-item pt-4">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDocs([...docs, { ...blankDocument, id: crypto.randomUUID() }])}>Add document</button>
      </div>
    </section>

    {(localError || error) && <p role="alert" className="rounded-xl bg-danger-surface px-4 py-3 text-sm font-medium text-danger">{localError || error}</p>}
    <div className="flex flex-wrap gap-4 pb-4">
      <button className="btn btn-primary" name="intent" value={entry ? "edit" : "create"} disabled={pending}>{pending ? "Saving…" : "Save service and form"}</button>
      {entry && <button className="btn btn-secondary text-danger" name="intent" value="delete" formNoValidate disabled={pending}>Delete service</button>}
    </div>
  </form>;
}
