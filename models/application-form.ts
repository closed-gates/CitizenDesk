// MODEL: rules for filling in an application form and saving it as a draft.
// No runtime imports except the import-free checklist rules, so `npm test` can run it directly.
import { appliesTo, type Condition } from "./checklist.ts";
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
export type FormDefinition = {
  slug: string;
  title: string;
  summary: string;
  department: Department; // reviews submitted applications
  source: { url: string; label: string; official: boolean; checkedOn: string };
  sections: Section[];
};
export type DraftValues = Record<string, string>;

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
