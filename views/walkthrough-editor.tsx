"use client";
// VIEW: create or edit one walkthrough, including adding and removing steps.

import { startTransition, useActionState, useRef, useState } from "react";
import { deleteWalkthroughGuide, saveWalkthroughGuide } from "@/controllers/walkthrough-manage-actions";
import type { WalkthroughManagementData } from "@/controllers/walkthrough-manage";
import type { WalkthroughMode } from "@/models/walkthrough-definitions";

type StepDraft = {
  id: string;
  key: string;
  title: string;
  bnTitle: string;
  summary: string;
  mode: WalkthroughMode;
  instructions: string;
  documents: string;
  fee: string;
  duration: string;
  tip: string;
};

const DRIVING_LICENCE_FEES = "৳5,075 for one category\n৳5,305 for two categories";
const NEW_SERVICE = "__new__";

function startingFeeChoices(slug: string, saved: string[] | undefined) {
  if (saved && saved.length > 0) return saved.join("\n");
  return slug === "driving-licence" ? DRIVING_LICENCE_FEES : "";
}

const blankStep = (id: string): StepDraft => ({
  id,
  key: "",
  title: "",
  bnTitle: "",
  summary: "",
  mode: "online",
  instructions: "",
  documents: "",
  fee: "",
  duration: "",
  tip: "",
});

function Field({
  label,
  value,
  onChange,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="field-label">
      {label}
      <input className="field-input" value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function WalkthroughEditor({
  guide,
  services,
  categories,
  departments,
  creating,
}: Pick<WalkthroughManagementData, "guide" | "services" | "categories" | "departments" | "creating">) {
  const [error, submit, pending] = useActionState(saveWalkthroughGuide, "");
  const [slug, setSlug] = useState(guide?.slug ?? services[0]?.slug ?? NEW_SERVICE);
  const [serviceName, setServiceName] = useState("");
  const [category, setCategory] = useState<string>(categories[0] ?? "");
  const [department, setDepartment] = useState(departments[0] ?? "");
  const addingService = creating && slug === NEW_SERVICE;
  const [title, setTitle] = useState(guide?.title ?? "");
  const [bnTitle, setBnTitle] = useState(guide?.bnTitle ?? "");
  const [intro, setIntro] = useState(guide?.intro ?? "");
  const [bnIntro, setBnIntro] = useState(guide?.bnIntro ?? "");
  const [sourceLabel, setSourceLabel] = useState(guide?.sourceLabel ?? "");
  const [sourceUrl, setSourceUrl] = useState(guide?.sourceUrl ?? "");
  const [estimatedRemaining, setEstimatedRemaining] = useState(guide?.estimatedRemaining ?? "");
  const [totalFeeLabel, setTotalFeeLabel] = useState(guide?.totalFeeLabel ?? "");
  const [feeChoices, setFeeChoices] = useState(startingFeeChoices(guide?.slug ?? services[0]?.slug ?? "", guide?.feeChoices));
  const [summaryDocuments, setSummaryDocuments] = useState(guide?.summaryDocuments.join("\n") ?? "");
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    guide
      ? guide.steps.map((step) => ({
          id: step.key,
          key: step.key,
          title: step.title,
          bnTitle: step.bnTitle === step.title ? "" : step.bnTitle,
          summary: step.summary,
          mode: step.mode,
          instructions: step.instructions,
          documents: step.documents.join("\n"),
          fee: step.fee,
          duration: step.duration,
          tip: step.tip,
        }))
      : [blankStep("new-1")],
  );
  const nextId = useRef(2);

  const update = (id: string, patch: Partial<StepDraft>) =>
    setSteps((current) => current.map((step) => (step.id === id ? { ...step, ...patch } : step)));

  const insertAfter = (id: string) => {
    const created = blankStep(`new-${nextId.current}`);
    nextId.current += 1;
    setSteps((current) => {
      const index = current.findIndex((step) => step.id === id);
      if (index < 0) return [...current, created];
      return [...current.slice(0, index + 1), created, ...current.slice(index + 1)];
    });
  };

  const payload = {
    slug: addingService ? "pending" : slug,
    newService: addingService ? { name: serviceName, category, department } : undefined,
    title,
    bnTitle,
    intro,
    bnIntro,
    sourceLabel,
    sourceUrl,
    estimatedRemaining,
    totalFeeLabel,
    feeChoices: feeChoices.split("\n"),
    summaryDocuments: summaryDocuments.split("\n"),
    steps: steps.map((step) => ({
      key: step.key,
      title: step.title,
      bnTitle: step.bnTitle,
      summary: step.summary,
      mode: step.mode,
      instructions: step.instructions,
      documents: step.documents.split("\n"),
      fee: step.fee,
      duration: step.duration,
      tip: step.tip,
    })),
  };

  const submitGuide = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData();
    data.set("intent", creating ? "create" : "edit");
    data.set("guide", JSON.stringify(payload));
    startTransition(() => submit(data));
  };

  return (
    <form onSubmit={submitGuide} className="mt-6 space-y-4">

      <section className="panel space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-heading">Guide</h2>
        {creating ? (
          <label className="field-label">
            Service
            <select
              className="field-input"
              value={slug}
              required
              onChange={(event) => {
                const next = event.target.value;
                setSlug(next);
                if (next === "driving-licence") setFeeChoices((current) => (current.trim() ? current : DRIVING_LICENCE_FEES));
              }}
            >
              {services.map((service) => (
                <option key={service.slug} value={service.slug}>
                  {service.name}
                </option>
              ))}
              <option value={NEW_SERVICE}>Add a new service</option>
            </select>
            <span className="field-hint">
              Choose a service that does not have a guide yet, or add one that is not in the list.
            </span>
          </label>
        ) : (
          <p className="text-sm text-secondary">
            Service: <span className="font-semibold text-ink">{guide?.serviceName}</span>
          </p>
        )}
        {addingService && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Service name" value={serviceName} onChange={setServiceName} />
            <label className="field-label">
              Category
              <select className="field-input" value={category} required onChange={(event) => setCategory(event.target.value)}>
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            {departments.length === 1 ? (
              <p className="text-sm text-secondary sm:col-span-2">
                Department: <span className="font-semibold text-ink">{department}</span>
              </p>
            ) : (
              <label className="field-label sm:col-span-2">
                Department
                <select className="field-input" value={department} required onChange={(event) => setDepartment(event.target.value)}>
                  {departments.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="text-sm text-secondary sm:col-span-2">
              The introduction and official source below are saved with the service. You can add its form questions later under Forms.
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" value={title} onChange={setTitle} />
          <Field label="Bangla title" value={bnTitle} onChange={setBnTitle} required={false} />
        </div>
        <label className="field-label">
          Introduction
          <textarea className="field-input" value={intro} required onChange={(event) => setIntro(event.target.value)} />
        </label>
        <label className="field-label">
          Bangla introduction
          <textarea className="field-input" value={bnIntro} onChange={(event) => setBnIntro(event.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Official source name" value={sourceLabel} onChange={setSourceLabel} />
          <Field label="Official source address" value={sourceUrl} onChange={setSourceUrl} />
          <Field label="Estimated time remaining" value={estimatedRemaining} onChange={setEstimatedRemaining} />
          <Field label="Total government fee" value={totalFeeLabel} onChange={setTotalFeeLabel} />
        </div>
        <label className="field-label">
          Fee choices on the application form
          <textarea className="field-input" value={feeChoices} onChange={(event) => setFeeChoices(event.target.value)} />
          <span className="field-hint">
            One choice on each line. Citizens pick one of these on the application form.
            {slug === "driving-licence" && " Each amount includes the learner licence, the final licence and postage."}
          </span>
        </label>
        <label className="field-label">
          Documents needed
          <textarea className="field-input" value={summaryDocuments} onChange={(event) => setSummaryDocuments(event.target.value)} />
          <span className="field-hint">One document on each line. These appear in the summary.</span>
        </label>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-heading">Steps</h2>
        {steps.map((step, index) => (
          <article key={step.id} className="panel space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-heading">Step {index + 1}</h3>
              <button
                type="button"
                className="text-sm font-semibold text-danger"
                disabled={steps.length === 1}
                onClick={() => setSteps((current) => current.filter((item) => item.id !== step.id))}
              >
                Remove step
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" value={step.title} onChange={(title) => update(step.id, { title })} />
              <Field label="Bangla title" value={step.bnTitle} onChange={(bnTitle) => update(step.id, { bnTitle })} required={false} />
            </div>
            <Field label="Summary" value={step.summary} onChange={(summary) => update(step.id, { summary })} />
            <label className="field-label">
              Where this step happens
              <select
                className="field-input"
                value={step.mode}
                onChange={(event) => update(step.id, { mode: event.target.value === "person" ? "person" : "online" })}
              >
                <option value="online">Online</option>
                <option value="person">In-person</option>
              </select>
            </label>
            <label className="field-label">
              Instructions
              <textarea className="field-input" required value={step.instructions} onChange={(event) => update(step.id, { instructions: event.target.value })} />
            </label>
            <label className="field-label">
              Documents for this step
              <textarea className="field-input" value={step.documents} onChange={(event) => update(step.id, { documents: event.target.value })} />
              <span className="field-hint">One document on each line.</span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Official fee" value={step.fee} onChange={(fee) => update(step.id, { fee })} />
              <Field label="Estimated duration" value={step.duration} onChange={(duration) => update(step.id, { duration })} />
            </div>
            <Field label="Tip" value={step.tip} onChange={(tip) => update(step.id, { tip })} required={false} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => insertAfter(step.id)}>
              Add a step
            </button>
          </article>
        ))}
      </section>

      {error && (
        <p className="rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending || (creating && services.length === 0)}>
        {pending ? "Saving…" : creating ? "Publish walkthrough" : "Save walkthrough"}
      </button>
    </form>
  );
}

export function DeleteWalkthroughForm({ slug }: { slug: string }) {
  return (
    <form
      action={deleteWalkthroughGuide}
      className="mt-8"
      onSubmit={(event) => {
        if (!window.confirm("Delete this walkthrough? Citizens will no longer see these steps.")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" className="text-sm font-semibold text-danger">
        Delete this walkthrough
      </button>
    </form>
  );
}
