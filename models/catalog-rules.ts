import { z } from "zod";
import { DEPARTMENTS } from "./departments.ts";

const text = z.string().trim().min(1);
const key = text.regex(/^[A-Za-z][A-Za-z0-9_]*$/).refine(value =>
  !(value in Object.prototype) && !["form", "intent", "service", "document"].includes(value),
  "Choose a different field key.");
const condition = z.record(key, z.array(text).min(1)).optional();
const url = z.url({ protocol: /^https?$/ });
const source = z.object({ label: text, url, official: z.boolean() });
const field = z.object({
  key, label: text, type: z.enum(["text", "tel", "date", "email", "select", "textarea"]),
  required: z.boolean().optional(), options: z.array(text).optional(), hint: text.optional(), showWhen: condition,
});
export const formContent = z.object({
  agencyLookup: z.boolean().optional(), title: text, summary: text, source: source.extend({ checkedOn: z.iso.date() }), documentsSource: source,
  sections: z.array(z.object({ title: text, note: text.optional(), showWhen: condition, fields: z.array(field).min(1) })).min(1),
  documents: z.array(z.object({ key, name: text, detail: z.string(), required: z.boolean(), when: condition })),
}).superRefine((form, ctx) => {
  const seen = new Set<string>();
  const choices = new Map<string, string[]>();
  const issue = (message: string) => ctx.addIssue({ code: "custom", message });
  function checkCondition(rule: Record<string, string[]> | undefined) {
    for (const [key, values] of Object.entries(rule ?? {})) {
      if (!values.every(value => choices.get(key)?.includes(value)))
        issue("Condition on " + key + " must use options from a preceding select field.");
    }
  }
  for (const section of form.sections) {
    checkCondition(section.showWhen);
    for (const field of section.fields) {
      checkCondition(field.showWhen);
      if (seen.has(field.key)) issue("Duplicate field key: " + field.key);
      seen.add(field.key);
      if (field.type === "select") {
        if (!field.options?.length || new Set(field.options).size !== field.options.length)
          issue("Provide distinct choices for " + field.label + ".");
        choices.set(field.key, field.options ?? []);
      }
    }
  }
  if (new Set(form.documents.map(doc => doc.key)).size !== form.documents.length) issue("Document keys must be unique.");
  for (const doc of form.documents) checkCondition(doc.when);
});

export const catalogEntry = z.object({
  slug: text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).refine(slug => slug !== "manage", "This URL is reserved."),
  name: text, agency: text, summary: text, category: z.enum(["identity","transport","tax","land","business","health","education","utilities","legal"]),
  sourceUrl: url, verifiedAt: z.iso.date().nullable(),
  sourceLinks: z.array(z.object({ label: text, url })),
  department: z.enum(DEPARTMENTS), definition: formContent,
});
export type CatalogEntry = z.infer<typeof catalogEntry>;
