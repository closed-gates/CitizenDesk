import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanDraft, type FormDefinition } from "./application-form.ts";

const form: FormDefinition = {
  slug: "test",
  title: "Test form",
  summary: "",
  department: "Department of Immigration and Passports",
  source: { url: "https://example.gov.bd", label: "test", official: true, checkedOn: "2026-11-22" },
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
