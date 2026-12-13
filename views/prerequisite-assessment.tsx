"use client";

import Link from "next/link";
import { useActionState } from "react";
import { answerPrerequisite } from "@/controllers/prerequisite-actions";
import type { PrerequisiteResult } from "@/controllers/prerequisites";
import type { PrerequisiteAnswer } from "@/models/prerequisite-rules";

const options: Record<PrerequisiteAnswer, string> = {
  current: "I have it and it is current",
  missing: "I do not have it",
  outdated: "It is outdated or needs correction",
  unsure: "I am not sure",
};
const actions = {
  missing: "Complete",
  outdated: "Update",
  unsure: "Check the status of",
};

export function PrerequisiteAssessment({ target, services, initial }: {
  target: { slug: string; name: string };
  services: { slug: string; name: string; agency: string }[];
  initial: NonNullable<PrerequisiteResult>;
}) {
  const [result, action, pending] = useActionState(answerPrerequisite, initial);
  if (!result) return <p role="status" className="panel p-6">This assessment plan changed. Start the assessment again.</p>;

  const first = result.steps[0];
  const firstService = services.find(service => service.slug === first?.question.serviceSlug);
  return <section className="panel space-y-5 p-6 sm:p-8" aria-busy={pending}>
    <h2 className="text-xl font-semibold">{target.name}</h2>
    <form action={action} className="space-y-4">
      <input type="hidden" name="slug" value={target.slug} />
      {Object.entries(result.answers).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
      {result.answered.length > 0 && <details>
        <summary className="cursor-pointer text-sm font-semibold">Review or change your answers</summary>
        <ul className="mt-3 divide-y divide-line">
          {result.answered.map(question => <li key={question.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div><p className="text-sm">{question.prompt}</p><p className="text-sm text-secondary">{options[result.answers[question.key]]}</p></div>
            <button className="btn btn-secondary btn-sm" name="edit" value={question.key} disabled={pending}
              aria-label={"Change answer for " + question.prompt}>Change answer</button>
          </li>)}
        </ul>
      </details>}
      {result.next && <fieldset key={result.next.key} disabled={pending} className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">{result.next.prompt}</legend>
        {Object.entries(options).map(([value, label]) => <button key={value}
          className="btn btn-secondary justify-start text-left" name={result.next!.key} value={value}>{label}</button>)}
      </fieldset>}
    </form>
    {!result.next && <div role="status" className="space-y-4">
      {first && firstService ? <>
        <div className="rounded-lg border border-line p-4">
          <h3 className="font-semibold">{first.answer === "unsure" ? "Verify this first" : "First blocker"}</h3>
          <p className="mt-1">{actions[first.answer]} {firstService.name}</p>
        </div>
        <h3 className="font-semibold">Resolution order</h3>
        <ol className="list-decimal space-y-3 pl-6">
          {result.steps.map(({ question, answer }) => {
            const service = services.find(item => item.slug === question.serviceSlug);
            return service && <li key={question.key}>
              <Link href={`/directory/${service.slug}`} className="font-medium text-primary underline">
                {actions[answer]} {service.name}
              </Link>
              {service.agency && <p className="text-sm text-secondary">{service.agency}</p>}
            </li>;
          })}
        </ol>
        {result.steps.some(step => step.answer === "unsure") &&
          <p className="text-sm text-secondary">Verify the uncertain items, then update your answers to reveal any follow-up steps.</p>}
      </> : <p>Your answers show no unresolved prerequisites in this plan.</p>}
      <Link className="btn btn-secondary btn-sm" href={`/directory/${target.slug}`}>View target service</Link>
    </div>}
  </section>;
}
