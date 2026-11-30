"use client";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { calculateFeeAction } from "@/controllers/fee-actions";
import type { FeeServiceOption } from "@/models/fees";

export function FeeCalculatorForm({ schedules }: { schedules: FeeServiceOption[] }) {
  const [state, action, pending] = useActionState(calculateFeeAction, null);
  const [showResult, setShowResult] = useState(false);
  const [slug, setSlug] = useState(schedules.find(item => item.slug === "national-id")?.slug ?? schedules[0].slug);
  const categories = [...new Set(schedules.map(item => item.category))];
  const schedule = schedules.find((item) => item.slug === slug)!;
  const estimate = state?.estimate;
  const result = showResult && !pending && !!estimate;
  const money = (amount: number, currency = schedule.currency) =>
    new Intl.NumberFormat("en-BD", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(amount / 100);
  const date = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(new Date(value + "T00:00:00Z"));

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
        <p className="mt-3 text-center text-secondary">Get an itemized fee and timeline before you apply.</p>
      </div>
      <form onSubmit={submit} hidden={result} className="mt-7 space-y-5">
        <div>
          <label htmlFor="fee-service" className="field-label">What do you need?</label>
          <select id="fee-service" name="service" value={slug} onChange={(event) => setSlug(event.target.value)} className="field-input">
            {categories.map(category => (
              <optgroup key={category} label={category.charAt(0).toUpperCase() + category.slice(1)}>
                {schedules.filter(item => item.category === category).map(item => (
                  <option key={item.slug} value={item.slug}>{item.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="field-label">Processing speed</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {(["standard", "express"] as const).map((speed) => (
              <label key={speed} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line-choice p-4 has-checked:border-selected has-checked:bg-selected-surface">
                <input type="radio" name="speed" value={speed} defaultChecked={speed === "express"} className="accent-selected" />
                <span><strong className="capitalize">{speed}</strong>
                  <span className="block text-sm text-secondary">{speed === "express" ? `${schedule.expressMin}–${schedule.expressMax}` : `${schedule.standardMin}–${schedule.standardMax}`} working days</span>
                </span>
                <span className="ml-auto text-sm text-primary">{speed === "express" ? "+" + money(schedule.expressCents) : "Regular fee"}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="fee-age" className="field-label">Applicant age</label><input id="fee-age" name="age" type="number" min="0" max="120" step="1" required defaultValue={34} className="field-input" /></div>
          <div><label htmlFor="fee-penalty" className="field-label">Penalty period</label>
            <select id="fee-penalty" name="penalty" defaultValue="1" className="field-input">
              <option value="0">On time</option><option value="1">1–3 months overdue</option><option value="2">More than 3 months overdue</option>
            </select>
          </div>
        </div>
        <p className="rounded-xl bg-notice p-4 text-sm text-notice-ink">Applicants under {schedule.youthUnder} receive a {schedule.youthPercent}% base-fee discount. Ages {schedule.seniorFrom} and over are exempt from the base fee.</p>
        {schedule.sample && <p className="text-sm text-secondary">Demo schedule using sample fees and timelines. Confirm official rates, exemptions, and processing times before applying.</p>}
        <p role="alert" className="text-sm text-danger">{state?.error}</p>
        <button disabled={pending} className="btn btn-primary w-full">{pending ? "Calculating…" : "Calculate my fee →"}</button>
      </form>
      {result && (
        <section aria-live="polite">
          <div className="text-center">
            <p className="text-sm font-semibold text-primary">Your fee estimate</p>
            <h1 className="mt-2 text-5xl font-bold tracking-tight" >{money(estimate.total, estimate.currency)}</h1>
            <p className="mt-3 text-secondary">Estimated total for {estimate.service.toLowerCase()}</p>
          </div>
          <div className="timeline-card mt-6 rounded-2xl p-5 text-white">
            <p className="text-sm text-timeline-detail">Estimated timeline · {estimate.speed}</p>
            <p className="mt-1 text-xl font-semibold">{estimate.days[0]}–{estimate.days[1]} working days</p>
            <p className="mt-1 text-sm text-timeline-detail">Ready between {date(estimate.readyFrom)} and {date(estimate.readyBy)}</p>
          </div>
          <div className="mt-4 rounded-2xl border border-line bg-white">
            <h2 className="p-5 text-lg font-semibold">Every charge, explained</h2>
            <dl className="px-5">{estimate.lines.map((line) => (
              <div key={line.label} className="flex items-center justify-between gap-4 border-t border-line-divider py-4">
                <dt>{line.label}<span className="block text-sm text-secondary">{line.description}</span></dt>
                <dd className="whitespace-nowrap font-semibold">{money(line.amount, estimate.currency)}</dd>
              </div>
            ))}</dl>
            <div className="flex justify-between rounded-b-2xl bg-total p-5 font-semibold"><span>Total payable</span><span>{money(estimate.total, estimate.currency)}</span></div>
          </div>
          <p className="mt-4 rounded-xl bg-protect p-4 text-sm text-secondary">
            {estimate.sample ? "Sample rates. " : ""}Working days exclude Fridays and Saturdays. Public holidays and office delays can change this estimate.
            {estimate.id && <span className="mt-2 block">Estimate saved to your account.</span>}
          </p>
          <Link href="/dashboard" className="btn btn-primary mt-5 w-full">Return to dashboard →</Link>
          <button type="button" onClick={() => setShowResult(false)} className="btn btn-secondary mt-3 w-full">← Change my details</button>
        </section>
      )}
    </section>
  );
}
