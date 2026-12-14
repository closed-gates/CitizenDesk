import assert from "node:assert/strict";
import { test } from "node:test";
import type { WalkthroughStep } from "./walkthrough-definitions.ts";
import {
  currentStepKey,
  DRIVING_LICENCE_FEE_CHOICES,
  feeChoicesForGuide,
  filterSteps,
  modeCounts,
  canToggleWalkthroughStep,
  parseCompletedKeys,
  parseWalkthroughDraft,
  progressPercent,
  stepRequiresPayment,
  toggleCompletedKey,
} from "./walkthrough.ts";

const steps: WalkthroughStep[] = [
  {
    key: "a",
    title: "A",
    bnTitle: "A",
    summary: "",
    mode: "online",
    instructions: "",
    documents: [],
    fee: "Free",
    duration: "1m",
    tip: "",
  },
  {
    key: "b",
    title: "B",
    bnTitle: "B",
    summary: "",
    mode: "person",
    instructions: "",
    documents: [],
    fee: "Free",
    duration: "1m",
    tip: "",
  },
  {
    key: "c",
    title: "C",
    bnTitle: "C",
    summary: "",
    mode: "online",
    instructions: "",
    documents: [],
    fee: "Free",
    duration: "1m",
    tip: "",
  },
];

test("parseCompletedKeys keeps a contiguous prefix of known keys", () => {
  assert.deepEqual(parseCompletedKeys(["a", "a", "nope", 3, "c"], steps), ["a"]);
  assert.deepEqual(parseCompletedKeys(["a", "b", "c"], steps), ["a", "b", "c"]);
  assert.deepEqual(parseCompletedKeys(["b", "c"], steps), []);
  assert.deepEqual(parseCompletedKeys(null, steps), []);
});

test("toggleCompletedKey only advances or undoes in order", () => {
  assert.equal(canToggleWalkthroughStep([], "a", steps), true);
  assert.equal(canToggleWalkthroughStep([], "b", steps), false);
  assert.deepEqual(toggleCompletedKey([], "b", steps), []);
  assert.deepEqual(toggleCompletedKey(["a"], "b", steps), ["a", "b"]);
  assert.deepEqual(toggleCompletedKey(["a", "b"], "c", steps), ["a", "b", "c"]);
  assert.deepEqual(toggleCompletedKey(["a", "b"], "a", steps), ["a", "b"]);
  assert.deepEqual(toggleCompletedKey(["a", "b"], "b", steps), ["a"]);
  assert.deepEqual(toggleCompletedKey(["a"], "missing", steps), ["a"]);
});

test("a guide draft needs a service, an introduction and at least one complete step", () => {
  const missing = parseWalkthroughDraft({ slug: "e-passport", title: "Renew", steps: [] });
  assert.equal(missing.ok, false);

  const saved = parseWalkthroughDraft({
    slug: "e-passport",
    title: "Renew your passport",
    intro: "Follow the steps.",
    sourceLabel: "e-Passport portal",
    sourceUrl: "https://www.epassport.gov.bd",
    estimatedRemaining: "5 working days",
    totalFeeLabel: "৳4,025+",
    summaryDocuments: "National ID\n\nCurrent passport",
    steps: [
      { title: "Pay the fee", summary: "Keep the receipt.", mode: "online", instructions: "Pay online.", documents: ["Receipt"], fee: "৳4,025", duration: "10 minutes", tip: "Save the receipt." },
      { title: "Pay the fee", summary: "Visit the office.", mode: "person", instructions: "Bring the receipt.", fee: "Free", duration: "1 hour", tip: "" },
    ],
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  assert.deepEqual(saved.data.summaryDocuments, ["National ID", "Current passport"]);
  assert.deepEqual(saved.data.steps.map((step) => step.key), ["pay-the-fee", "pay-the-fee-2"]);
  assert.equal(saved.data.steps[1].mode, "person");
  assert.equal(saved.data.bnTitle, "Renew your passport");
  assert.deepEqual(saved.data.feeChoices, []);
});

test("driving licence fee choices are the one-category and two-category totals", () => {
  assert.deepEqual(feeChoicesForGuide("driving-licence", []), DRIVING_LICENCE_FEE_CHOICES);
  assert.deepEqual(feeChoicesForGuide("driving-licence", ["৳5,075 for one category"]), ["৳5,075 for one category"]);
  assert.deepEqual(feeChoicesForGuide("e-passport", []), []);
});

test("filter, progress and current step helpers", () => {
  assert.equal(filterSteps(steps, "online").length, 2);
  assert.equal(filterSteps(steps, "person").length, 1);
  assert.equal(progressPercent(1, 4), 25);
  assert.equal(currentStepKey(steps, ["a"]), "b");
  assert.equal(currentStepKey(steps, ["a", "b", "c"]), null);
  assert.deepEqual(modeCounts(steps), { total: 3, online: 2, person: 1 });
});

test("stepRequiresPayment hides free and no-extra fees", () => {
  assert.equal(stepRequiresPayment("Free"), false);
  assert.equal(stepRequiresPayment("Free to draft"), false);
  assert.equal(stepRequiresPayment("No extra official fee"), false);
  assert.equal(stepRequiresPayment("Included in ৳1,170"), false);
  assert.equal(stepRequiresPayment("Free–৳50"), true);
  assert.equal(stepRequiresPayment("৳1,500"), true);
});
