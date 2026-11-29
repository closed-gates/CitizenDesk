// MODEL: step-by-step walkthrough rules (Module 1, member 2).
// Import-free so `npm test` can run it directly. Database access lives in walkthrough-progress.ts.
import type { WalkthroughDefinition, WalkthroughStep } from "./walkthrough-definitions";

export type WalkthroughModeFilter = "all" | "online" | "person";

export function parseCompletedKeys(raw: unknown, steps: WalkthroughStep[]): string[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(steps.map((step) => step.key));
  return [...new Set(raw.filter((key): key is string => typeof key === "string" && allowed.has(key)))];
}

export function toggleCompletedKey(completed: string[], key: string, steps: WalkthroughStep[]): string[] {
  if (!steps.some((step) => step.key === key)) return completed;
  return completed.includes(key) ? completed.filter((item) => item !== key) : [...completed, key];
}

export function filterSteps(steps: WalkthroughStep[], filter: WalkthroughModeFilter) {
  if (filter === "all") return steps;
  return steps.filter((step) => step.mode === filter);
}

export function progressPercent(completedCount: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((completedCount / total) * 100);
}

export function currentStepKey(steps: WalkthroughStep[], completed: string[]) {
  return steps.find((step) => !completed.includes(step.key))?.key ?? null;
}

export function modeCounts(steps: WalkthroughStep[]) {
  return {
    total: steps.length,
    online: steps.filter((step) => step.mode === "online").length,
    person: steps.filter((step) => step.mode === "person").length,
  };
}

export function remainingLabel(guide: WalkthroughDefinition, completedCount: number) {
  return completedCount >= guide.steps.length ? "Complete" : guide.estimatedRemaining;
}
