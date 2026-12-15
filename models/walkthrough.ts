// MODEL: step-by-step walkthrough rules (Module 1, member 2).
// Import-free so `npm test` can run it directly. Database access lives in walkthrough-progress.ts.
import type { WalkthroughDefinition, WalkthroughStep } from "./walkthrough-definitions";

export type WalkthroughModeFilter = "all" | "online" | "person";

export function parseCompletedKeys(raw: unknown, steps: WalkthroughStep[]): string[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(steps.map((step) => step.key));
  const known = new Set(raw.filter((key): key is string => typeof key === "string" && allowed.has(key)));
  // Keep only a contiguous prefix so progress always advances in order.
  const ordered: string[] = [];
  for (const step of steps) {
    if (!known.has(step.key)) break;
    ordered.push(step.key);
  }
  return ordered;
}

/** Citizens may only complete the next step in order, and may only undo the latest completed step. */
export function canToggleWalkthroughStep(completed: string[], key: string, steps: WalkthroughStep[]) {
  const index = steps.findIndex((step) => step.key === key);
  if (index < 0) return false;
  if (completed.includes(key)) {
    return steps.slice(index + 1).every((step) => !completed.includes(step.key));
  }
  return steps.slice(0, index).every((step) => completed.includes(step.key));
}

export function toggleCompletedKey(completed: string[], key: string, steps: WalkthroughStep[]): string[] {
  if (!canToggleWalkthroughStep(completed, key, steps)) return completed;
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

/** Citizen UI: hide the fee chip when the step does not ask for a payment. */
export function stepRequiresPayment(fee: string) {
  const value = fee.trim().toLowerCase();
  if (!value) return false;
  if (/^(no extra|included)\b/.test(value)) return false;
  if (/^free\b/.test(value) && !/[৳$€£]/.test(value) && !/\d/.test(value)) return false;
  return true;
}

export const DRIVING_LICENCE_SLUG = "driving-licence";

// Shown on the driving licence form until an admin saves different choices on its walkthrough.
export const DRIVING_LICENCE_FEE_CHOICES = ["৳5,075 for one category", "৳5,305 for two categories"];

export function readFeeChoices(raw: unknown) {
  return lines(raw, 6, 180);
}

export function feeChoicesForGuide(slug: string, stored: string[]) {
  if (stored.length > 0) return stored;
  return slug === DRIVING_LICENCE_SLUG ? [...DRIVING_LICENCE_FEE_CHOICES] : [];
}

type DraftResult = { ok: true; data: WalkthroughDefinition } | { ok: false; error: string };

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

const lines = (value: unknown, maxItems: number, maxLength: number) => {
  const source = Array.isArray(value) ? value : typeof value === "string" ? value.split("\n") : [];
  return source
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxLength));
};

function stepKey(title: string, used: Set<string>) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "step";
  let key = base;
  let n = 2;
  while (used.has(key)) {
    key = `${base}-${n}`;
    n += 1;
  }
  used.add(key);
  return key;
}

// Staff editor payload. Bangla fields are optional; a blank one falls back to the English text.
export function parseWalkthroughDraft(raw: unknown): DraftResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Check the guide and try saving again." };
  const input = raw as Record<string, unknown>;
  const slug = text(input.slug, 80);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { ok: false, error: "Choose the service this guide belongs to." };
  }
  const title = text(input.title, 140);
  const intro = text(input.intro, 600);
  const sourceLabel = text(input.sourceLabel, 120);
  const sourceUrl = text(input.sourceUrl, 300);
  const estimatedRemaining = text(input.estimatedRemaining, 80);
  const totalFeeLabel = text(input.totalFeeLabel, 40);
  if (!title) return { ok: false, error: "Enter the guide title." };
  if (!intro) return { ok: false, error: "Enter a short introduction." };
  if (!sourceLabel || !sourceUrl) return { ok: false, error: "Name the official source and its web address." };
  try {
    const url = new URL(sourceUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("bad protocol");
  } catch {
    return { ok: false, error: "The official source must be an http or https address." };
  }
  if (!estimatedRemaining) return { ok: false, error: "Enter the estimated time remaining." };
  if (!totalFeeLabel) return { ok: false, error: "Enter the total government fee, or “Free”." };

  if (!Array.isArray(input.steps) || input.steps.length === 0) {
    return { ok: false, error: "Add at least one step." };
  }
  if (input.steps.length > 24) return { ok: false, error: "A guide can have at most 24 steps." };

  const used = new Set<string>();
  const steps: WalkthroughStep[] = [];
  for (const item of input.steps) {
    if (!item || typeof item !== "object") return { ok: false, error: "One of the steps is incomplete." };
    const step = item as Record<string, unknown>;
    const stepTitle = text(step.title, 160);
    const summary = text(step.summary, 280);
    const instructions = text(step.instructions, 800);
    const fee = text(step.fee, 40);
    const duration = text(step.duration, 40);
    if (!stepTitle || !summary || !instructions || !fee || !duration) {
      return { ok: false, error: `Complete every field for “${stepTitle || "a step"}”.` };
    }
    if (step.mode !== "online" && step.mode !== "person") {
      return { ok: false, error: `Mark “${stepTitle}” as online or in-person.` };
    }
    const requested = text(step.key, 48);
    let key = stepKey(stepTitle, used);
    if (requested && !used.has(requested) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requested)) {
      used.delete(key);
      used.add(requested);
      key = requested;
    }
    steps.push({
      key,
      title: stepTitle,
      bnTitle: text(step.bnTitle, 160) || stepTitle,
      summary,
      mode: step.mode,
      instructions,
      documents: lines(step.documents, 12, 140),
      fee,
      duration,
      tip: text(step.tip, 280),
    });
  }

  return {
    ok: true,
    data: {
      slug,
      title,
      bnTitle: text(input.bnTitle, 160) || title,
      intro,
      bnIntro: text(input.bnIntro, 600) || intro,
      sourceUrl,
      sourceLabel,
      estimatedRemaining,
      totalFeeLabel,
      summaryDocuments: lines(input.summaryDocuments, 12, 140),
      feeChoices: lines(input.feeChoices, 6, 180),
      steps,
    },
  };
}
