export type FeeInput = { service: string; speed: "standard" | "express"; age: number; penalty: number };
export type FeeSchedule = {
  slug: string; name: string; currency: string; baseCents: number; expressCents: number;
  standardMin: number; standardMax: number; expressMin: number; expressMax: number;
  lateShortCents: number; lateLongCents: number; youthPercent: number;
  youthUnder: number; seniorFrom: number; sample: boolean;
};
export type FeeEstimate = ReturnType<typeof calculateFee>;
export const penaltyPeriods = ["On time", "1–3 months overdue", "More than 3 months overdue"];

export function parseFeeSettings(value: unknown): Omit<FeeInput, "service"> | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if ((input.speed !== "standard" && input.speed !== "express") ||
      typeof input.age !== "number" || !Number.isInteger(input.age) || input.age < 0 || input.age > 120 ||
      typeof input.penalty !== "number" || !Number.isInteger(input.penalty) || input.penalty < 0 || input.penalty > 2) return null;
  return { speed: input.speed, age: input.age, penalty: input.penalty };
}

export function parseFeeInput(value: unknown): FeeInput | null {
  const settings = parseFeeSettings(value);
  if (!settings) return null;
  const service = (value as Record<string, unknown>).service;
  return typeof service === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(service) ? { ...settings, service } : null;
}

// Bangladesh offices work Sunday–Thursday. Government holidays need a separate calendar.
export function workingDate(today: string, days: number) {
  const date = new Date(today + "T00:00:00Z");
  while (days > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (![5, 6].includes(date.getUTCDay())) days--;
  }
  return date.toISOString().slice(0, 10);
}

export function calculateFee(schedule: FeeSchedule, input: FeeInput, today: string) {
  const lines = [{ label: "Government base fee", description: schedule.name, amount: schedule.baseCents }];
  const discount = input.age >= schedule.seniorFrom ? schedule.baseCents
    : input.age < schedule.youthUnder ? Math.round(schedule.baseCents * schedule.youthPercent / 100) : 0;
  if (discount) lines.push({
    label: input.age >= schedule.seniorFrom ? "Senior exemption" : "Youth discount",
    description: input.age >= schedule.seniorFrom ? "Base fee waived" : `${schedule.youthPercent}% off the base fee`,
    amount: -discount,
  });
  if (input.speed === "express") lines.push({ label: "Express processing", description: "Priority service surcharge", amount: schedule.expressCents });
  if (input.penalty) lines.push({
    label: "Late renewal penalty", description: penaltyPeriods[input.penalty],
    amount: input.penalty === 1 ? schedule.lateShortCents : schedule.lateLongCents,
  });
  const days = input.speed === "express" ? [schedule.expressMin, schedule.expressMax] : [schedule.standardMin, schedule.standardMax];
  return {
    service: schedule.name, serviceSlug: schedule.slug, currency: schedule.currency, sample: schedule.sample,
    speed: input.speed, lines, total: lines.reduce((sum, line) => sum + line.amount, 0),
    days, readyFrom: workingDate(today, days[0]), readyBy: workingDate(today, days[1]),
  };
}

export type FeeSelection = Omit<FeeInput, "service"> & { services: string[] };

export function parseFeeSelection(value: unknown): FeeSelection | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (!Array.isArray(input.services) || input.services.length === 0) return null;
  const entries = input.services.map(service => parseFeeInput({ ...input, service }));
  if (entries.some(entry => !entry)) return null;
  return {
    services: [...new Set(entries.map(entry => entry!.service))],
    speed: entries[0]!.speed, age: entries[0]!.age, penalty: entries[0]!.penalty,
  };
}

export function calculateCombinedFees(schedules: FeeSchedule[], input: FeeSelection, today: string) {
  const selected = [...new Set(input.services)].map(slug => schedules.find(schedule => schedule.slug === slug));
  if (!selected.length || selected.some(schedule => !schedule)) return null;
  const currency = selected[0]!.currency;
  if (selected.some(schedule => schedule!.currency !== currency)) return null;
  const estimates = selected.map(schedule =>
    calculateFee(schedule!, { ...input, service: schedule!.slug }, today));
  const days = [
    Math.max(...estimates.map(estimate => estimate.days[0])),
    Math.max(...estimates.map(estimate => estimate.days[1])),
  ];
  return {
    estimates, currency, speed: input.speed,
    baseTotal: selected.reduce((sum, schedule) => sum + schedule!.baseCents, 0),
    total: estimates.reduce((sum, estimate) => sum + estimate.total, 0),
    sample: estimates.some(estimate => estimate.sample),
    days, readyFrom: workingDate(today, days[0]), readyBy: workingDate(today, days[1]),
  };
}
