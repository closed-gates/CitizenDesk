import Link from "next/link";
import type { FeeCalculatorData } from "@/controllers/fees";
import { removeSavedFeeEstimate } from "@/controllers/fee-actions";
import { AppHeader } from "./app-header";
import { FeeCalculatorForm } from "./fee-calculator-form";

export function FeeCalculatorView({ viewer, schedules, canManage, citizen, history }: FeeCalculatorData) {
  return <div className="min-h-dvh">
    <AppHeader name={viewer.name} role={viewer.role} current="/fees" />
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      {canManage && <div className="mb-5 flex justify-end"><Link href="/fees/manage" className="btn btn-secondary">Manage fee schedules</Link></div>}
      {schedules.length ? <FeeCalculatorForm schedules={schedules} /> : <section className="panel p-6">
        <h1 className="text-2xl font-bold">Fee and timeline calculator</h1>
        <p className="mt-3 text-secondary">No fee schedules are published yet. An admin or approved employee can add fees for published services using Manage fee schedules.</p>
      </section>}
      {citizen && <section className="panel mt-6 p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Your saved estimates</h2>
        <p className="mt-1 text-sm text-secondary">Each row preserves the rates used when that service was calculated. The most recent 30 estimates appear here.</p>
        {!history.length ? <p className="mt-4 text-secondary">Your calculated estimates will appear here.</p> : <ul className="mt-4 divide-y divide-line">
          {history.map(item => {
            const snapshot = item.result && typeof item.result === "object" && !Array.isArray(item.result) ? item.result : {};
            const name = typeof snapshot.service === "string" ? snapshot.service : item.serviceSlug;
            const currency = typeof snapshot.currency === "string" && /^[A-Z]{3}$/.test(snapshot.currency) ? snapshot.currency : null;
            return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div><p className="font-semibold">{name}</p>
                <p className="text-sm text-secondary">{currency ? new Intl.NumberFormat("en-BD", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(item.totalCents / 100) : `${item.totalCents} minor units`} · {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(item.createdAt)}</p>
              </div>
              <form action={removeSavedFeeEstimate}><input type="hidden" name="id" value={item.id} /><button className="btn btn-secondary btn-sm">Delete estimate</button></form>
            </li>;
          })}
        </ul>}
      </section>}
    </main>
  </div>;
}
