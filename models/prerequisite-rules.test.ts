import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzePrerequisites, prerequisiteQuestionnaire, type PrerequisiteQuestion } from "./prerequisite-rules.ts";

const questions: PrerequisiteQuestion[] = [
  { key: "q1", prompt: "Is your identity record current?", serviceSlug: "identity", requires: ["q2"], when: null },
  { key: "q2", prompt: "Is your birth record current?", serviceSlug: "birth", requires: [], when: null },
  { key: "q3", prompt: "Do you have supporting evidence?", serviceSlug: "support", requires: [], when: "q2" },
  { key: "q5", prompt: "Is your address record current?", serviceSlug: "address", requires: [], when: null },
  { key: "q4", prompt: "Is your registration current?", serviceSlug: "registration", requires: ["q1", "q3"], when: null },
];

test("The analyzer asks dependencies first and gives a resolution order for missing or outdated services", () => {
  assert.equal(analyzePrerequisites(questions, {})?.next?.key, "q2");
  const result = analyzePrerequisites(questions, { q1: "outdated", q2: "missing", q3: "missing", q4: "missing", q5: "current" });
  assert.equal(result?.next, null);
  assert.deepEqual(result?.steps.map(step => [step.question.key, step.answer]), [
    ["q2", "missing"], ["q1", "outdated"], ["q3", "missing"], ["q4", "missing"],
  ]);
});

test("Changing a branch answer discards the hidden follow-up and uncertainty is surfaced", () => {
  const result = analyzePrerequisites(questions, { q1: "current", q2: "unsure", q3: "missing", q4: "current", q5: "current" });
  assert.equal(result?.answers.q3, undefined);
  assert.deepEqual(result?.steps.map(step => [step.question.key, step.answer]), [["q2", "unsure"]]);
  assert.equal(analyzePrerequisites(questions, { q1: "current", q2: "current", q4: "current", q5: "current" })?.steps.length, 0);
});

test("Staff cannot publish loops or references to unconfigured questions", () => {
  assert.equal(prerequisiteQuestionnaire.safeParse(questions).success, true);
  assert.equal(prerequisiteQuestionnaire.safeParse(questions.map(q => q.key === "q2" ? { ...q, when: "q1" } : q)).success, false);
  assert.equal(prerequisiteQuestionnaire.safeParse(questions.map(q => q.key === "q2" ? { ...q, requires: ["q6"] } : q)).success, false);
});
