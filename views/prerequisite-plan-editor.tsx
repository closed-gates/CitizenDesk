"use client";

import { startTransition, useActionState } from "react";
import { changePrerequisitePlan } from "@/controllers/prerequisite-actions";
import type { PrerequisiteEditorData } from "@/controllers/prerequisites";

const keys = ["q1", "q2", "q3", "q4", "q5", "q6"];

export function PrerequisitePlanEditor({ target, services, questions }: Pick<PrerequisiteEditorData, "services" | "questions"> & {
  target: PrerequisiteEditorData["targets"][number];
}) {
  const [message, action, pending] = useActionState(changePrerequisitePlan, "");
  return <section className="panel space-y-4 p-6">
        <h2 className="text-xl font-semibold">{target.name}</h2>
        <p className="text-sm text-secondary">Set at least four questions to Always. Link each question to the service that resolves it, and add up to two follow-ups as needed. Resolution services can come from any department, including the same department as the target.</p>
        <form action={action} className="space-y-4" onSubmit={event => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          const data = new FormData(event.currentTarget, submitter);
          startTransition(() => action(data));
        }}>
          <input type="hidden" name="slug" value={target.slug} />
          {keys.map((key, index) => {
            const question = questions?.find(item => item.key === key);
            return <fieldset key={key} className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-2">
              <legend className="px-2 font-semibold">Question {index + 1}{index >= 4 ? " (optional)" : ""}</legend>
              <label className="sm:col-span-2"><span className="field-label">Question text</span>
                <input name={key + "Prompt"} defaultValue={question?.prompt} className="field-input" maxLength={220} required={index < 4} />
              </label>
              <label><span className="field-label">Resolution service</span>
                <select name={key + "Service"} defaultValue={question?.serviceSlug ?? ""} className="field-input" required={index < 4}>
                  <option value="">Select a service</option>
                  {question && !services.some(service => service.slug === question.serviceSlug) &&
                    <option value={question.serviceSlug}>Unavailable service (replace before saving)</option>}
                  {services.map(service => <option key={service.slug} value={service.slug}
                    disabled={service.slug === target.slug}>
                    {service.name}{service.slug === target.slug ? " (current target)" : service.agency ? " / " + service.agency : ""}
                  </option>)}
                </select>
              </label>
              <label><span className="field-label">Ask this question</span>
                <select name={key + "When"} defaultValue={question?.when ?? ""} className="field-input">
                  <option value="">Always</option>
                  {keys.filter(item => item !== key).map(item => <option key={item} value={item}>If question {item.slice(1)} is missing or outdated</option>)}
                </select>
              </label>
              <fieldset className="sm:col-span-2">
                <legend className="field-label">Complete these steps first</legend>
                <div className="flex flex-wrap gap-3">
                  {keys.filter(item => item !== key).map(item => <label key={item} className="flex items-center gap-1 text-sm">
                    <input type="checkbox" name={key + "Requires"} value={item} defaultChecked={question?.requires.includes(item)} />
                    Question {item.slice(1)}
                  </label>)}
                </div>
              </fieldset>
            </fieldset>;
          })}
          {message && <p role="alert" className="text-sm text-danger">{message}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" name="intent" value="save" disabled={pending}>Publish plan</button>
            {target.prerequisitePlan && <button className="btn btn-secondary" name="intent" value="delete" formNoValidate disabled={pending}
              onClick={event => { if (!window.confirm("Remove this service's prerequisite plan?")) event.preventDefault(); }}>Remove plan</button>}
          </div>
        </form>
      </section>
}
