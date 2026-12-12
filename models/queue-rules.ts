export type Stage = "WAITING" | "CALLED" | "IN_SERVICE" | "COMPLETED" | "CANCELLED";
export const stageLabel: Record<Stage, string> = {
  WAITING: "Waiting", CALLED: "Called to desk", IN_SERVICE: "In service",
  COMPLETED: "Completed", CANCELLED: "Cancelled",
};

export type QueueEntry = {
  id: number; stage: Stage; minutes: number | null; desk: number | null;
  events: { stage: Stage; at: Date }[];
};

export function serviceMinutes(entry: QueueEntry) {
  const start = entry.events.find(e => e.stage === "IN_SERVICE");
  const end = entry.events.find(e => e.stage === "COMPLETED");
  return start && end ? Math.max(1, Math.ceil((+end.at - +start.at) / 60000)) : null;
}

export function mayRequeue(calledAt: Date, now: Date) {
  return +now - +calledAt >= 60000;
}

// Entries arrive in appointment priority order. An idle desk used today can call immediately.
export function queueForecast(entries: QueueEntry[], startingMinutes: number | null, now: Date) {
  const completed = entries.map(serviceMinutes).filter((m): m is number => m !== null);
  const typical = completed.length ? Math.round(completed.reduce((a, b) => a + b, 0) / completed.length) : startingMinutes;
  const desks = new Map<number, number | null>();
  for (const row of entries) {
    if (row.desk !== null) desks.set(row.desk, 0);
  }
  for (const row of entries) {
    if (row.desk === null || (row.stage !== "CALLED" && row.stage !== "IN_SERVICE")) continue;
    const duration = row.minutes ?? typical;
    const elapsed = row.stage === "IN_SERVICE" ? Math.floor((+now - +row.events.at(-1)!.at) / 60000) : 0;
    desks.set(row.desk, duration === null ? null : Math.max(1, duration - elapsed));
  }
  const available = desks.size ? [...desks.values()] : [0];
  const waits = new Map<number, { ahead: number; low: number | null; high: number | null }>();
  for (const row of entries.filter(r => r.stage === "WAITING")) {
    const known = available.filter((v): v is number => v !== null);
    const wait = known.length ? Math.min(...known) : null;
    waits.set(row.id, { ahead: waits.size, low: wait === null ? null : Math.floor(wait / 5) * 5, high: wait === null ? null : Math.floor(wait / 5) * 5 + 5 });
    const duration = row.minutes ?? typical;
    if (wait !== null) available[available.indexOf(wait)] = duration === null ? null : wait + duration;
  }
  return { typical, waits };
}

