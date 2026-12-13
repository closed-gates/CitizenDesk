import Link from "next/link";
import { PrerequisitePlanEditor } from "./prerequisite-plan-editor";
import type { PrerequisiteEditorData } from "@/controllers/prerequisites";
import { AppHeader } from "./app-header";


export function PrerequisiteManager({ targets, services, questions, slug, viewer }: PrerequisiteEditorData) {
  const target = targets.find(service => service.slug === slug);
  return <>
    <AppHeader {...viewer} current="/prerequisites" />
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-10">
      <section className="panel space-y-4 p-6">
        <Link href="/prerequisites" className="text-sm text-primary underline">Back to prerequisite analyzer</Link>
        <h1 className="text-2xl font-bold">Manage prerequisite plans</h1>
        {targets.length ? <form action="/prerequisites/manage" className="flex flex-wrap items-end gap-3">
          <label className="grow"><span className="field-label">Target service</span>
            <select name="service" defaultValue={slug ?? ""} className="field-input" required>
              <option value="" disabled>Select a service</option>
              {targets.map(service => <option key={service.slug} value={service.slug}>
                {service.name}{service.prerequisitePlan ? " (published)" : ""}
              </option>)}
            </select>
          </label>
          <button className="btn btn-secondary">Open plan</button>
        </form> : <p className="text-sm text-secondary">No published services are available to manage.</p>}
      </section>
      {target && <PrerequisitePlanEditor key={target.slug} target={target} services={services} questions={questions} />}
    </main>
  </>;
}
