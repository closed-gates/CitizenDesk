"use client";

import { startTransition, useActionState } from "react";
import { changeFeeSchedule } from "@/controllers/fee-manage-actions";
import type { FeeManagementData } from "@/controllers/fee-manage";

const moneyFields = [
  ["baseFee", "Base fee (৳)", "baseCents"],
  ["expressFee", "Express surcharge (৳)", "expressCents"],
  ["lateShortFee", "Penalty for 1–3 months overdue (৳)", "lateShortCents"],
  ["lateLongFee", "Penalty for more than 3 months overdue (৳)", "lateLongCents"],
] as const;
const timeFields = [
  ["standardMin", "Standard minimum working days"],
  ["standardMax", "Standard maximum working days"],
  ["expressMin", "Express minimum working days"],
  ["expressMax", "Express maximum working days"],
] as const;
const ageFields = [
  ["youthPercent", "Youth base-fee discount (%)", 100],
  ["youthUnder", "Youth discount applies below age", 120],
  ["seniorFrom", "Base-fee exemption starts at age", 121],
] as const;

export function FeeEditor({ services, entry, creating }: Pick<FeeManagementData, "services" | "entry" | "creating">) {
  const [error, action, pending] = useActionState(changeFeeSchedule, "");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(data));
  }
  const available = creating ? services.filter(service => !service.feeSchedule) : services;
  return <form onSubmit={submit} className="panel mt-6 space-y-6 p-5 sm:p-7">
    <div>
      <label htmlFor="schedule-service" className="field-label">Service</label>
      {entry ? <><input type="hidden" name="slug" value={entry.slug} /><p className="field-input">{entry.service.name}</p></> : (
        <select id="schedule-service" name="slug" required defaultValue="" className="field-input">
          <option value="" disabled>Choose a service you manage</option>
          {available.map(service => <option key={service.slug} value={service.slug}>{service.name}</option>)}
        </select>
      )}
      {!available.length && creating && <p className="field-hint">Every service you manage already has a fee schedule. Edit an existing schedule or add a service through Forms.</p>}
    </div>
    <fieldset>
      <legend className="text-lg font-semibold">Fees in Bangladeshi taka</legend>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{moneyFields.map(([name, label, key]) => (
        <div key={name}><label htmlFor={name} className="field-label">{label}</label>
          <input id={name} name={name} type="number" min="0" max="21474836.47" step="0.01" required defaultValue={entry ? (entry[key] / 100).toFixed(2) : ""} className="field-input" />
        </div>
      ))}</div>
    </fieldset>
    <fieldset>
      <legend className="text-lg font-semibold">Processing timelines</legend>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{timeFields.map(([name, label]) => (
        <div key={name}><label htmlFor={name} className="field-label">{label}</label>
          <input id={name} name={name} type="number" min="1" max="3650" step="1" required defaultValue={entry?.[name] ?? ""} className="field-input" />
        </div>
      ))}</div>
    </fieldset>
    <fieldset>
      <legend className="text-lg font-semibold">Age rules</legend>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">{ageFields.map(([name, label, max]) => (
        <div key={name}><label htmlFor={name} className="field-label">{label}</label>
          <input id={name} name={name} type="number" min="0" max={max} step="1" required defaultValue={entry?.[name] ?? ""} className="field-input" />
        </div>
      ))}</div>
      <p className="field-hint">Set the youth discount to 0 to disable it. A senior age of 121 disables the senior exemption for supported applicant ages.</p>
    </fieldset>
    <label className="flex items-center gap-3"><input name="sample" type="checkbox" defaultChecked={entry?.sample ?? false} className="accent-selected" />Mark this as a sample schedule</label>
    <p role="alert" className="text-sm text-danger">{error}</p>
    <div className="flex flex-wrap gap-3">
      <button disabled={pending || (creating && !available.length)} name="intent" value={creating ? "create" : "edit"} className="btn btn-primary">{pending ? "Saving…" : creating ? "Create fee schedule" : "Save fee schedule"}</button>
      {!creating && <button disabled={pending} name="intent" value="delete" formNoValidate className="btn btn-secondary text-danger">Delete fee schedule</button>}
    </div>
    {!creating && <p className="field-hint">Deleting a schedule preserves saved estimate snapshots. Citizens will see that fees are unavailable until a new schedule is published.</p>}
  </form>;
}
