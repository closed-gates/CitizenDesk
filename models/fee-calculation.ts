export type FeeInput = { service: string; speed: "standard" | "express"; age: number; penalty: number };
export type FeeSchedule = {
  slug: string; name: string; currency: string; baseCents: number; expressCents: number;
  standardMin: number; standardMax: number; expressMin: number; expressMax: number;
  lateShortCents: number; lateLongCents: number; youthPercent: number;
  youthUnder: number; seniorFrom: number; sample: boolean;
};
export type FeeEstimate = ReturnType<typeof calculateFee>;
export const penaltyPeriods = ["On time", "1–3 months overdue", "More than 3 months overdue"];

export function parseFeeInput(value: unknown): FeeInput | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (typeof input.service !== "string" || !/^[a-z0-9-]{1,80}$/.test(input.service) ||
      (input.speed !== "standard" && input.speed !== "express") ||
      typeof input.age !== "number" || !Number.isInteger(input.age) || input.age < 0 || input.age > 120 ||
      typeof input.penalty !== "number" || !Number.isInteger(input.penalty) || input.penalty < 0 || input.penalty > 2) return null;
  return { service: input.service, speed: input.speed, age: input.age, penalty: input.penalty };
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
