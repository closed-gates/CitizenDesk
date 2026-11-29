import type { FeeCalculatorData } from "@/controllers/fees";
import Link from "next/link";
import { FeeCalculatorForm } from "./fee-calculator-form";

export function FeeCalculatorView({ viewer, schedules }: FeeCalculatorData) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line-header bg-frame px-4 py-4"><div className="mx-auto flex max-w-3xl justify-between gap-4"><Link href="/dashboard" className="font-semibold text-primary">← CitizenDesk dashboard</Link><span className="text-secondary">{viewer.name}</span></div></header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        {schedules.length ? <FeeCalculatorForm schedules={schedules} /> : (
          <section className="panel p-6">
            <h1 className="text-2xl font-bold">Fee and timeline calculator</h1>
            <p className="mt-3 text-secondary">No fee schedules are available yet. Published schedules will appear here.</p>
          </section>
        )}
      </main>
    </div>
  );
}
