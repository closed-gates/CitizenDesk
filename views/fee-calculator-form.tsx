"use client";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { calculateFeeAction } from "@/controllers/fee-actions";
import { FeeCheckoutButton } from "./fee-payment-controls";
import type { FeeServiceOption } from "@/models/fees";

export function FeeCalculatorForm({ schedules }: { schedules: FeeServiceOption[] }) {
  const [state, action, pending] = useActionState(calculateFeeAction, null);
  const [showResult, setShowResult] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const categories = [...new Set(schedules.map(item => item.category))];
  const chosen = schedules.filter(item => selected.includes(item.slug));
  const currency = chosen[0]?.currency ?? "BDT";
  const sameCurrency = chosen.every(item => item.currency === currency);
  const baseTotal = chosen.reduce((total, item) => total + item.baseCents, 0);
  const expressTotal = chosen.reduce((total, item) => total + item.expressCents, 0);
  const estimate = state?.estimate;
  const result = showResult && !pending && !!estimate;
  const money = (amount: number, code = currency) =>
    new Intl.NumberFormat("en-BD", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).format(amount / 100);
  const date = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(new Date(value + "T00:00:00Z"));

  function toggle(slug: string) {
    setSelected(current => current.includes(slug) ? current.filter(item => item !== slug) : [...current, slug]);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setShowResult(true);
    startTransition(() => action(form));
  }

  return (
    <section className="panel p-5 sm:p-9">
      <ol aria-label="Estimate progress" className="mb-7 flex justify-center gap-5 text-sm text-secondary">
        <li aria-current={!result ? "step" : undefined}>1. Your details</li>
        <li aria-current={result ? "step" : undefined} className={result ? "font-semibold text-primary" : ""}>2. Your estimate</li>
      </ol>
      <div hidden={result}>
        <h1 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Know the cost.<br />Plan with confidence.</h1>
        <p className="mt-3 text-center text-secondary">Select your services and get a combined fee estimate.</p>
      </div>
      <form onSubmit={submit} hidden={result} className="mt-7 space-y-5">
        <fieldset disabled={pending}>
          <legend className="field-label">What do you need?</legend>
          <p className="mb-3 text-sm text-secondary">Select one or more services.</p>
          <div className="max-h-80 space-y-4 overflow-y-auto rounded-xl border border-line p-4">
            {categories.map(category => (
              <fieldset key={category}>
                <legend className="mb-2 font-semibold capitalize">{category}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {schedules.filter(item => item.category === category).map(item => (
                    <label key={item.slug} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-choice p-3 has-checked:border-selected has-checked:bg-selected-surface">
                      <input type="checkbox" name="services" value={item.slug} checked={selected.includes(item.slug)} onChange={() => toggle(item.slug)} className="mt-1 accent-selected" />
                      <span className="text-sm">{item.name}<span className="block text-secondary">Base fee {money(item.baseCents, item.currency)}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="mt-3 flex justify-between gap-4 rounded-xl bg-total p-4">
            <span>Combined base fees ({chosen.length} selected)</span>
            <strong>{sameCurrency ? money(baseTotal) : "Choose one currency"}</strong>
          </div>
        </fieldset>
        <p className="text-sm text-secondary">The following settings apply to every selected service. Discounts and additional fees are calculated separately for each service.</p>
        <fieldset>
          <legend className="field-label">Processing speed</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {(["standard", "express"] as const).map(speed => (
              <label key={speed} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line-choice p-4 has-checked:border-selected has-checked:bg-selected-surface">
                <input type="radio" name="speed" value={speed} defaultChecked={speed === "standard"} className="accent-selected" />
                <span><strong className="capitalize">{speed}</strong><span className="block text-sm text-secondary">Timelines shown for each service</span></span>
                <span className="ml-auto text-sm text-primary">{speed === "express" && sameCurrency ? "+" + money(expressTotal) : "Regular fee"}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="fee-age" className="field-label">Applicant age</label><input id="fee-age" name="age" type="number" min="0" max="120" step="1" required  className="field-input" /></div>
          <div><label htmlFor="fee-penalty" className="field-label">Penalty period</label>
            <select id="fee-penalty" name="penalty" defaultValue="0" className="field-input">
              <option value="0">On time</option><option value="1">1–3 months overdue</option><option value="2">More than 3 months overdue</option>
            </select>
          </div>
        </div>
        <p className="rounded-xl bg-notice p-4 text-sm text-notice-ink">Age discounts and exemptions are applied using the fee schedule for each service.</p>
        {chosen.some(item => item.sample) && <p className="text-sm text-secondary">Demo schedules use sample fees and timelines. Confirm official rates, exemptions, and processing times before applying.</p>}
        <p role="alert" className="text-sm text-danger">{state?.error}</p>
        <button disabled={pending || !chosen.length || !sameCurrency} className="btn btn-primary w-full">{pending ? "Calculating…" : "Calculate combined fees →"}</button>
      </form>
      {result && (
        <section aria-live="polite">
          <div className="text-center">
            <p className="text-sm font-semibold text-primary">Your combined fee estimate</p>
            <h1 className="mt-2 text-5xl font-bold tracking-tight">{money(estimate.total, estimate.currency)}</h1>
            <p className="mt-3 text-secondary">Total for {estimate.estimates.length} selected {estimate.estimates.length === 1 ? "service" : "services"}</p>
          </div>
          <div className="timeline-card mt-6 rounded-2xl p-5 text-white">
            <p className="text-sm text-timeline-detail">Estimated time for all services · {estimate.speed}</p>
            <p className="mt-1 text-xl font-semibold">{estimate.days[0]}–{estimate.days[1]} working days</p>
            <p className="mt-1 text-sm text-timeline-detail">If applications are processed in parallel, all could be ready between {date(estimate.readyFrom)} and {date(estimate.readyBy)}.</p>
          </div>
          <div className="mt-4 rounded-2xl border border-line bg-white">
            <h2 className="p-5 text-lg font-semibold">Every charge, explained</h2>
            {estimate.estimates.map(item => (
              <section key={item.serviceSlug} className="border-t border-line-divider px-5 py-4">
                <h3 className="font-semibold">{item.service}</h3>
                <p className="mt-1 text-sm text-secondary">{item.days[0]}–{item.days[1]} working days · {date(item.readyFrom)} to {date(item.readyBy)}</p>
                <dl>{item.lines.map(line => (
                  <div key={line.label} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <dt>{line.label}<span className="block text-secondary">{line.description}</span></dt>
                    <dd className="whitespace-nowrap font-semibold">{money(line.amount, item.currency)}</dd>
                  </div>
                ))}</dl>
                <p className="flex justify-between border-t border-line-divider pt-3 font-semibold"><span>Service subtotal</span><span>{money(item.total, item.currency)}</span></p>
              </section>
            ))}
            <div className="space-y-3 rounded-b-2xl bg-total p-5">
              <p className="flex justify-between"><span>Combined base fees</span><span>{money(estimate.baseTotal, estimate.currency)}</span></p>
              <p className="flex justify-between font-semibold"><span>Total payable</span><span>{money(estimate.total, estimate.currency)}</span></p>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-protect p-4 text-sm text-secondary">
            {estimate.sample ? "Sample rates. " : ""}Working days exclude Fridays and Saturdays. Public holidays and office delays can change these estimates.
          </p>
          {estimate.paymentId && <div className="mt-5 space-y-2">
            <p className="text-sm text-secondary">SSLCOMMERZ sandbox. Use test payment details.</p>
            <FeeCheckoutButton key={estimate.paymentId} id={estimate.paymentId} collectBilling label="Pay fees with SSLCOMMERZ (test)" />
          </div>}
          <Link href="/dashboard" className="btn btn-primary mt-5 w-full">Return to dashboard →</Link>
          <button type="button" onClick={() => setShowResult(false)} className="btn btn-secondary mt-3 w-full">← Change my details</button>
        </section>
      )}
    </section>
  );
}
