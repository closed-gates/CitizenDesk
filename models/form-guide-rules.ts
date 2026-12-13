// MODEL: pure validation and formatting rules for Form Guides.
// Import-free so `npm test` can run it directly.

export type ContentStatus = "DRAFT" | "PUBLISHED";

export type FormGuideField = {
  id: string;
  sectionTitle: string;
  fieldLabel: string;
  plainExplanation: string;
  sampleExample: string;
  commonMistake: string;
  requiredNote: string;
};

export const OTHER_SERVICE_VALUE = "__OTHER__";

export type FormGuideInput = {
  slug: string;
  serviceSlug: string | null;
  customService: string;
  title: string;
  summary: string;
  status: ContentStatus;
  blankFormUrl: string | null;
  blankFormLabel: string;
  blankFormNote: string;
  sourceAgency: string;
  sourceUrl: string | null;
  formVersion: string;
  lastReviewedAt: string | null;
  sampleFields: FormGuideField[];
  generalTips: string;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function slugifyGuideText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isValidIsoDay(raw: string): boolean {
  if (!ISO_DAY_RE.test(raw)) return false;
  const date = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === raw;
}

export function parseSampleFields(raw: unknown): FormGuideField[] {
  if (!Array.isArray(raw)) return [];
  const fields: FormGuideField[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const fieldLabel = typeof record.fieldLabel === "string" ? record.fieldLabel.trim() : "";
    const plainExplanation = typeof record.plainExplanation === "string" ? record.plainExplanation.trim() : "";
    if (!fieldLabel && !plainExplanation) continue;
    fields.push({
      id: typeof record.id === "string" && record.id.trim() ? record.id.trim() : `field-${i + 1}`,
      sectionTitle: typeof record.sectionTitle === "string" ? record.sectionTitle.trim() : "",
      fieldLabel,
      plainExplanation,
      sampleExample: typeof record.sampleExample === "string" ? record.sampleExample.trim() : "",
      commonMistake: typeof record.commonMistake === "string" ? record.commonMistake.trim() : "",
      requiredNote: typeof record.requiredNote === "string" ? record.requiredNote.trim() : "",
    });
  }
  return fields;
}

export function validateFormGuideInput(raw: Record<string, unknown>):
  | { ok: true; data: FormGuideInput }
  | { ok: false; error: string } {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title.length < 3 || title.length > 160) {
    return { ok: false, error: "Title must be between 3 and 160 characters." };
  }

  const rawSlug = typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  const slug = rawSlug || slugifyGuideText(title);
  if (!slug || !SLUG_RE.test(slug) || slug.length > 90) {
    return { ok: false, error: "Slug must contain only lowercase letters, numbers, and hyphens." };
  }

  const summary = typeof raw.summary === "string" ? raw.summary.trim() : "";
  if (summary.length < 10 || summary.length > 600) {
    return { ok: false, error: "Summary must be between 10 and 600 characters." };
  }

  const status = raw.status === "PUBLISHED" ? "PUBLISHED" : raw.status === "DRAFT" ? "DRAFT" : null;
  if (!status) {
    return { ok: false, error: "Choose either Draft or Published status." };
  }

  const serviceSlugRaw = typeof raw.serviceSlug === "string" ? raw.serviceSlug.trim() : "";
  const customServiceRaw = typeof raw.customService === "string" ? raw.customService.trim().slice(0, 160) : "";
  if (serviceSlugRaw === OTHER_SERVICE_VALUE && customServiceRaw.length < 2) {
    return { ok: false, error: "Please enter a service name (at least 2 characters)." };
  }
  const serviceSlug = serviceSlugRaw && serviceSlugRaw !== OTHER_SERVICE_VALUE ? serviceSlugRaw : null;
  const customService = serviceSlugRaw === OTHER_SERVICE_VALUE ? customServiceRaw : "";

  const blankFormUrlRaw = typeof raw.blankFormUrl === "string" ? raw.blankFormUrl.trim() : "";
  if (blankFormUrlRaw && !isValidHttpUrl(blankFormUrlRaw)) {
    return { ok: false, error: "Official blank form URL must start with https:// or http://." };
  }
  const blankFormUrl = blankFormUrlRaw || null;
  const blankFormLabel = typeof raw.blankFormLabel === "string" ? raw.blankFormLabel.trim().slice(0, 140) : "";
  const blankFormNote = typeof raw.blankFormNote === "string" ? raw.blankFormNote.trim().slice(0, 500) : "";

  const sourceAgency = typeof raw.sourceAgency === "string" ? raw.sourceAgency.trim().slice(0, 160) : "";
  const sourceUrlRaw = typeof raw.sourceUrl === "string" ? raw.sourceUrl.trim() : "";
  if (sourceUrlRaw && !isValidHttpUrl(sourceUrlRaw)) {
    return { ok: false, error: "Official source URL must start with https:// or http://." };
  }
  const sourceUrl = sourceUrlRaw || null;
  const formVersion = typeof raw.formVersion === "string" ? raw.formVersion.trim().slice(0, 80) : "";

  const lastReviewedRaw = typeof raw.lastReviewedAt === "string" ? raw.lastReviewedAt.trim() : "";
  if (lastReviewedRaw && !isValidIsoDay(lastReviewedRaw)) {
    return { ok: false, error: "Last reviewed date must be a valid YYYY-MM-DD date." };
  }
  const lastReviewedAt = lastReviewedRaw || null;

  let parsedFieldsRaw: unknown = raw.sampleFields;
  if (typeof parsedFieldsRaw === "string") {
    try {
      parsedFieldsRaw = JSON.parse(parsedFieldsRaw);
    } catch {
      return { ok: false, error: "Annotated sample fields could not be read. Please check the field rows." };
    }
  }
  const sampleFields = parseSampleFields(parsedFieldsRaw);
  for (let i = 0; i < sampleFields.length; i += 1) {
    const f = sampleFields[i];
    if (!f.fieldLabel || !f.plainExplanation) {
      return {
        ok: false,
        error: `Sample field row ${i + 1} must include both a field label and a plain-language explanation.`,
      };
    }
    if (f.fieldLabel.length > 160 || f.plainExplanation.length > 1000 || f.sampleExample.length > 300 || f.commonMistake.length > 500) {
      return {
        ok: false,
        error: `Sample field row ${i + 1} exceeds the maximum length.`,
      };
    }
  }

  const generalTips = typeof raw.generalTips === "string" ? raw.generalTips.trim().slice(0, 2000) : "";

  return {
    ok: true,
    data: {
      slug,
      serviceSlug,
      customService,
      title,
      summary,
      status,
      blankFormUrl,
      blankFormLabel,
      blankFormNote,
      sourceAgency,
      sourceUrl,
      formVersion,
      lastReviewedAt,
      sampleFields,
      generalTips,
    },
  };
}
