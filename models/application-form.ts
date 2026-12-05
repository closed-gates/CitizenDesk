// MODEL: rules for filling in an application form and saving it as a draft.
// No runtime imports except the import-free checklist rules, so `npm test` can run it directly.
import { appliesTo, type Condition, type Question } from "./checklist.ts";
import type { Department } from "./departments.ts";

export type Field = {
  key: string;
  label: string;
  type: "text" | "date" | "email" | "tel" | "select" | "textarea";
  required?: boolean;
  options?: string[]; // select only
  hint?: string;
  showWhen?: Condition; // e.g. { maritalStatus: ["Married"] }: shown and kept only then
};
export type Section = { title: string; note?: string; showWhen?: Condition; fields: Field[] };
// A document the citizen uploads with the form. It applies when its condition matches the form
// answers ({} or absent: always). Required ones must be uploaded before the form can be submitted.
export type DocumentRule = { key: string; name: string; detail: string; required: boolean; when?: Condition };
export type FormDefinition = {
  slug: string;
  title: string;
  summary: string;
  department: Department; // reviews submitted applications
  agencyLookup?: boolean; // The issuing agency returns the result directly.
  source: { url: string; label: string; official: boolean; checkedOn: string };
  sections: Section[];
  documents: DocumentRule[];
  // Where the document list comes from; shown on the checklist and the form.
  documentsSource: { url: string; label: string; official: boolean };
};
export type DraftValues = Record<string, string>;

export const GOVERNMENT_FEE_KEY = "governmentFee";

// Puts the walkthrough's fee choices on the citizen form as one required choice.
export function withFeeChoices(form: FormDefinition, choices: string[]): FormDefinition {
  if (choices.length === 0) return form;
  if (form.sections.some((section) => section.fields.some((field) => field.key === GOVERNMENT_FEE_KEY))) return form;
  const section: Section = {
    title: "Government fee",
    note: "Choose one category or two. The amount includes the learner licence, the final licence and postage.",
    fields: [
      {
        key: GOVERNMENT_FEE_KEY,
        label: "Total government fee",
        type: "select",
        required: true,
        options: choices,
        hint: "Includes the learner licence, the final licence and postage.",
      },
    ],
  };
  return { ...form, sections: [section, ...form.sections] };
}

const MAX_LENGTH = 300;
const VALID: Partial<Record<Field["type"], RegExp>> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  tel: /^\+?[\d\s()-]{7,20}$/,
};

// A field counts only when it and its section are shown for these answers.
export const isShown = (item: { showWhen?: Condition }, values: DraftValues) =>
  !item.showWhen || appliesTo(item.showWhen, values);

// Cleans a submitted form into a draft. Unknown keys and fields hidden by the answers are dropped,
// so stale values (a spouse's name after switching to "Single") are not kept. Partial drafts are
// fine; `missing` lists required fields still empty, `invalid` lists values in the wrong format.
export function cleanDraft(form: FormDefinition, raw: Record<string, unknown>) {
  const submitted: DraftValues = {};
  for (const [key, value] of Object.entries(raw)) if (typeof value === "string") submitted[key] = value.trim();

  const values: DraftValues = {};
  const missing: string[] = [];
  const invalid: string[] = [];
  for (const section of form.sections) {
    if (!isShown(section, submitted)) continue;
    for (const field of section.fields) {
      if (!isShown(field, submitted)) continue;
      const value = submitted[field.key] ?? "";
      if (!value) {
        if (field.required) missing.push(field.label);
        continue;
      }
      const wrongOption = field.type === "select" && !field.options?.includes(value);
      if (value.length > MAX_LENGTH || wrongOption || VALID[field.type]?.test(value) === false) {
        invalid.push(field.label);
        continue;
      }
      values[field.key] = value;
    }
  }
  return { values, missing, invalid };
}

// The documents that apply to these answers, in the form's order. The checklist and the upload
// step both use this, so they can never disagree.
export const applicableDocuments = (form: FormDefinition, values: DraftValues) =>
  form.documents.filter((document) => !document.when || appliesTo(document.when, values));

// Names of required documents that apply but have not been uploaded.
export const missingDocuments = (form: FormDefinition, values: DraftValues, uploadedKeys: string[]) =>
  applicableDocuments(form, values)
    .filter((document) => document.required && !uploadedKeys.includes(document.key))
    .map((document) => document.name);

// The checklist asks only the form questions the documents depend on (plus the questions those
// depend on to be shown), with the form's own wording and options.
export function checklistQuestions(form: FormDefinition): Question[] {
  const fields = form.sections.flatMap(section => section.fields.map(field => {
    if (!section.showWhen) return field;
    const showWhen = { ...section.showWhen };
    for (const [key, choices] of Object.entries(field.showWhen ?? {}))
      showWhen[key] = showWhen[key] ? choices.filter(choice => showWhen[key].includes(choice)) : choices;
    return { ...field, showWhen };
  }));
  const needed = new Set(form.documents.flatMap((document) => Object.keys(document.when ?? {})));
  for (let grew = true; grew;) {
    grew = false;
    for (const field of fields)
      if (needed.has(field.key))
        for (const key of Object.keys(field.showWhen ?? {})) if (!needed.has(key)) grew = needed.add(key) !== null;
  }
  return fields
    .filter((field) => needed.has(field.key) && field.type === "select")
    .map((field) => ({
      key: field.key,
      label: field.label,
      options: (field.options ?? []).map((option) => ({ value: option, label: option })),
      showWhen: field.showWhen,
    }));
}
