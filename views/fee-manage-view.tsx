import Link from "next/link";
import type { FeeManagementData } from "@/controllers/fee-manage";
import { AppHeader } from "./app-header";
import { FeeEditor } from "./fee-editor";

export function FeeManageView({ viewer, scope, editing, creating, entry, services }: FeeManagementData) {
  return <div className="page-shell">
    <AppHeader name={viewer.name} role={viewer.role} current="/fees" />
    <main className="page-main">
      <Link href={editing ? "/fees/manage" : "/fees"} className="text-sm font-semibold text-primary underline">← {editing ? "Manage fee schedules" : "Fee calculator"}</Link>
      <h1 className="mt-4 text-3xl font-bold">{editing ? creating ? "Add a fee schedule" : "Edit fee schedule" : "Manage fee schedules"}</h1>
      <p className="page-lead">{scope ? `Manage fees for ${scope}.` : "Manage fees across every department."}</p>
      {editing ? <FeeEditor services={services} entry={entry} creating={creating} /> : <>
        <Link href="/fees/manage?add=1" className="btn btn-primary mt-6">Add fee schedule</Link>
        {!services.length ? <p className="panel mt-6 p-6 text-secondary">No published services in your department. Add a service and form through Forms to publish its fee schedule.</p> : (
          <ul className="panel mt-6 divide-y divide-line px-5">{services.map(service => (
            <li key={service.slug} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div><p className="font-semibold">{service.name}</p>
                <p className="text-sm text-secondary">{service.form?.department} · {service.feeSchedule ? `Base fee ${new Intl.NumberFormat("en-BD", { style: "currency", currency: service.feeSchedule.currency, currencyDisplay: "narrowSymbol" }).format(service.feeSchedule.baseCents / 100)}` : "No fee schedule"}</p>
              </div>
              <Link href={service.feeSchedule ? `/fees/manage?edit=${service.slug}` : "/fees/manage?add=1"} className="btn btn-secondary btn-sm">{service.feeSchedule ? "Edit fees" : "Add fees"}</Link>
            </li>
          ))}</ul>
        )}
      </>}
    </main>
  </div>;
}
