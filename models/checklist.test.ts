import assert from "node:assert/strict";
import { test } from "node:test";
import { buildChecklist, describeCondition, parseAnswers, type Question, type Requirement } from "./checklist.ts";

const questions: Question[] = [
  {
    key: "applicationType",
    label: "Is this a new application or a renewal?",
    options: [
      { value: "new", label: "New" },
      { value: "renewal", label: "Renewal" },
    ],
  },
  {
    key: "ageGroup",
    label: "How old is the applicant?",
    options: [
      { value: "under18", label: "Under 18" },
      { value: "adult", label: "18 or older" },
    ],
  },
];

const requirements: Requirement[] = [
  { name: "Application summary", detail: null, when: {} },
  { name: "Previous passport", detail: "Original", when: { applicationType: ["renewal"] } },
  { name: "Birth certificate", detail: null, when: { ageGroup: ["under18"] } },
  { name: "Old NID", detail: null, when: { applicationType: ["renewal"], ageGroup: ["adult"] } },
];

test("every question must be answered with one of its options", () => {
  assert.equal(parseAnswers(questions, { applicationType: "new" }).ok, false);
  assert.equal(parseAnswers(questions, { applicationType: "lost", ageGroup: "adult" }).ok, false);
  const r = parseAnswers(questions, { applicationType: "new", ageGroup: "adult", extra: "ignored" });
  assert.ok(r.ok);
  assert.deepEqual(r.data, { applicationType: "new", ageGroup: "adult" });
});

test("only requirements whose every condition matches are listed", () => {
  const names = (answers: Record<string, string>) => buildChecklist(requirements, answers).map((r) => r.name);
  assert.deepEqual(names({ applicationType: "new", ageGroup: "adult" }), ["Application summary"]);
  assert.deepEqual(names({ applicationType: "renewal", ageGroup: "under18" }), [
    "Application summary",
    "Previous passport",
    "Birth certificate",
  ]);
  assert.deepEqual(names({ applicationType: "renewal", ageGroup: "adult" }), [
    "Application summary",
    "Previous passport",
    "Old NID",
  ]);
});

test("conditions are described with the questionnaire's own labels", () => {
  assert.equal(describeCondition(questions, {}), "Always");
  assert.equal(
    describeCondition(questions, { applicationType: ["renewal"], ageGroup: ["under18", "adult"] }),
    "Renewal, and Under 18 or 18 or older",
  );
});
