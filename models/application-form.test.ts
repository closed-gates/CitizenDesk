import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applicableDocuments,
  checklistQuestions,
  cleanDraft,
  GOVERNMENT_FEE_KEY,
  missingDocuments,
  type FormDefinition,
  withFeeChoices,
} from "./application-form.ts";
import { FORMS } from "./form-definitions.ts";

const form: FormDefinition = {
  slug: "test",
  title: "Test form",
  summary: "",
  department: "Department of Immigration and Passports",
  source: { url: "https://example.gov.bd", label: "test", official: true, checkedOn: "2026-11-22" },
  documentsSource: { url: "https://example.gov.bd", label: "test", official: true },
  documents: [
    { key: "id", name: "ID card", detail: "", required: true },
    { key: "marriage", name: "Marriage certificate", detail: "", required: true, when: { marital: ["Married"] } },
    { key: "extra", name: "Extra", detail: "", required: false },
  ],
  sections: [
    {
      title: "Personal",
      fields: [
        { key: "name", label: "Full name", type: "text", required: true },
        { key: "dob", label: "Date of birth", type: "date", required: true },
        { key: "marital", label: "Marital status", type: "select", options: ["Single", "Married"], required: true },
        { key: "spouse", label: "Spouse's name", type: "text", required: true, showWhen: { marital: ["Married"] } },
      ],
    },
    {
      title: "Lost passport",
      showWhen: { reason: ["Lost"] },
      fields: [{ key: "gd", label: "GD number", type: "text", required: true }],
    },
  ],
};

test("a partial draft keeps what was filled and lists what is missing", () => {
  const r = cleanDraft(form, { name: "  Rahim Uddin ", marital: "Single" });
  assert.deepEqual(r.values, { name: "Rahim Uddin", marital: "Single" });
  assert.deepEqual(r.missing, ["Date of birth"]);
  assert.deepEqual(r.invalid, []);
});

test("fields hidden by an answer are dropped, not kept or required", () => {
  const r = cleanDraft(form, { name: "A", dob: "2000-01-31", marital: "Single", spouse: "Old value", gd: "12" });
  assert.equal(r.values.spouse, undefined);
  assert.equal(r.values.gd, undefined);
  const married = cleanDraft(form, { name: "A", dob: "2000-01-31", marital: "Married" });
  assert.deepEqual(married.missing, ["Spouse's name"]);
});

test("wrong formats and unknown options are rejected", () => {
  const r = cleanDraft(form, { name: "A", dob: "31/01/2000", marital: "Widowed", unknown: "x" });
  assert.deepEqual(r.invalid, ["Date of birth", "Marital status"]);
  assert.deepEqual(r.values, { name: "A" });
});

test("documents follow the answers; only required ones block submitting", () => {
  const single = { marital: "Single" };
  assert.deepEqual(
    applicableDocuments(form, single).map((d) => d.key),
    ["id", "extra"],
  );
  assert.deepEqual(
    applicableDocuments(form, { marital: "Married" }).map((d) => d.key),
    ["id", "marriage", "extra"],
  );
  assert.deepEqual(missingDocuments(form, { marital: "Married" }, ["id"]), ["Marriage certificate"]);
  assert.deepEqual(missingDocuments(form, single, ["id"]), []);
});

test("the checklist asks the form's own questions that documents depend on", () => {
  assert.deepEqual(
    checklistQuestions(form).map((q) => q.key),
    ["marital"],
  );
  const passport = FORMS.find((f) => f.slug === "e-passport")!;
  const keys = checklistQuestions(passport).map((q) => q.key);
  // reissueReason only shows for a re-issue, so applicationType is asked too
  assert.ok(keys.includes("reissueReason") && keys.includes("applicationType"));
});

test("every document rule names a real select question and real options", () => {
  for (const f of FORMS) {
    const fields = f.sections.flatMap((s) => s.fields);
    for (const document of f.documents)
      for (const [key, values] of Object.entries(document.when ?? {})) {
        const field = fields.find((x) => x.key === key);
        assert.ok(field?.type === "select", `${f.slug}/${document.key}: ${key} is not a select field`);
        for (const value of values)
          assert.ok(field.options?.includes(value), `${f.slug}/${document.key}: "${value}" is not an option of ${key}`);
      }
    assert.equal(new Set(f.documents.map((d) => d.key)).size, f.documents.length, `${f.slug}: duplicate document keys`);
  }
});

test("a walkthrough fee choice becomes a required select on the citizen form", () => {
  const withFees = withFeeChoices(form, ["৳5,075 for one category", "৳5,305 for two categories"]);
  const field = withFees.sections[0].fields[0];
  assert.equal(field.key, GOVERNMENT_FEE_KEY);
  assert.equal(field.required, true);
  assert.deepEqual(field.options, ["৳5,075 for one category", "৳5,305 for two categories"]);
  const kept = cleanDraft(withFees, { governmentFee: "৳5,075 for one category", name: "A", dob: "2000-01-01", marital: "Single" });
  assert.equal(kept.values.governmentFee, "৳5,075 for one category");
  assert.equal(withFeeChoices(withFees, ["৳5,305 for two categories"]).sections.length, withFees.sections.length);
});

test("checklist follow-up questions inherit the form section's visibility", () => {
  const conditional: FormDefinition = {
    ...form,
    sections: [
      { title: "Start", fields: [{ key: "mode", label: "Application type", type: "select", options: ["New", "Renew"] }] },
      { ...form.sections[0], showWhen: { mode: ["Renew"] } },
    ],
  };
  const questions = checklistQuestions(conditional);
  assert.deepEqual(questions.map(q => q.key), ["mode", "marital"]);
  assert.deepEqual(questions[1].showWhen, { mode: ["Renew"] });
});
