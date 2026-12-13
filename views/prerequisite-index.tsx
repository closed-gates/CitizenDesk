import Link from "next/link";
import type { PrerequisiteIndexData, PrerequisiteResult } from "@/controllers/prerequisites";
import { AppHeader } from "./app-header";
import { PrerequisiteAssessment } from "./prerequisite-assessment";

export function PrerequisiteIndex({ viewer, targets, slug, canManage, selected, initial }: PrerequisiteIndexData & {
  initial: PrerequisiteResult;
}) {
  return <>
    <AppHeader {...viewer} current="/prerequisites" />
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <section className="panel space-y-4 p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Inter-agency prerequisite analyzer</h1>
        <p className="text-sm text-secondary">Check which services you need to complete before starting your application.</p>
        {canManage && <Link className="btn btn-secondary btn-sm" href="/prerequisites/manage">Manage prerequisite plans</Link>}
        {targets.length ? <form className="flex flex-wrap items-end gap-3" action="/prerequisites">
          <label className="min-w-0 grow">
            <span className="field-label">Target service</span>
            <select name="service" className="field-input" defaultValue={slug ?? ""} required>
              <option value="" disabled>Select a service</option>
              {targets.map(target => <option key={target.slug} value={target.slug}>{target.name}</option>)}
            </select>
          </label>
          <button className="btn btn-primary">Start assessment</button>
        </form> : <p className="text-sm text-secondary">No prerequisite plans have been published yet.</p>}
        {slug && !selected && <p role="status" className="text-sm text-secondary">That plan is unavailable. Choose another service or check its directory listing.</p>}
      </section>
      {selected && initial && <PrerequisiteAssessment key={selected.target.slug} target={selected.target}
        services={selected.services.map(service => ({
          slug: service.slug, name: service.name, agency: service.agency || service.form?.department || "",
        }))} initial={initial} />}
    </main>
  </>;
}
