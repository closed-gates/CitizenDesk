import assert from "node:assert/strict";
import { test } from "node:test";
import type { WalkthroughStep } from "./walkthrough-definitions.ts";
import {
  currentStepKey,
  filterSteps,
  modeCounts,
  parseCompletedKeys,
  progressPercent,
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

test("parseCompletedKeys keeps only known keys and drops duplicates", () => {
  assert.deepEqual(parseCompletedKeys(["a", "a", "nope", 3, "c"], steps), ["a", "c"]);
  assert.deepEqual(parseCompletedKeys(null, steps), []);
});

test("toggleCompletedKey adds and removes a step", () => {
  assert.deepEqual(toggleCompletedKey(["a"], "b", steps), ["a", "b"]);
  assert.deepEqual(toggleCompletedKey(["a", "b"], "a", steps), ["b"]);
  assert.deepEqual(toggleCompletedKey(["a"], "missing", steps), ["a"]);
});

test("filter, progress and current step helpers", () => {
  assert.equal(filterSteps(steps, "online").length, 2);
  assert.equal(filterSteps(steps, "person").length, 1);
  assert.equal(progressPercent(1, 4), 25);
  assert.equal(currentStepKey(steps, ["a"]), "b");
  assert.equal(currentStepKey(steps, ["a", "b", "c"]), null);
  assert.deepEqual(modeCounts(steps), { total: 3, online: 2, person: 1 });
});
