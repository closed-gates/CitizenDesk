// MODEL: pure validation and topic rules for the FAQ and Help Center.
// Import-free so `npm test` can run it directly.

import { isValidHttpUrl, isValidIsoDay, slugifyGuideText, type ContentStatus } from "./form-guide-rules.ts";

export const FAQ_TOPICS = [
  { value: "USING_CITIZENDESK", label: "Using CitizenDesk", description: "Account setup, checklists, drafts, uploads, and tracking." },
  { value: "DOCUMENTS_AND_CHECKLISTS", label: "Documents & checklists", description: "Required attachments, originals, and verification rules." },
  { value: "FEES_AND_PAYMENTS", label: "Fees & payments", description: "Fee calculations, payment steps, and cancellations." },
  { value: "APPLICATIONS_AND_REVIEWS", label: "Applications & reviews", description: "Submitting forms, department review, and corrections." },
  { value: "APPOINTMENTS_AND_OFFICES", label: "Appointments & offices", description: "Office locator, document visits, and rescheduling." },
  { value: "SCAM_SHIELD_AND_COMPLAINTS", label: "Scam Shield & complaints", description: "Checking official domains, reporting scams, and filing complaints." },
  { value: "GOVERNMENT_SERVICES", label: "Government services", description: "Service rules, eligibility, and agency procedures." },
  { value: "OTHER", label: "Others", description: "Other topics specified by an administrator." },
] as const;

export const OTHER_SERVICE_VALUE = "__OTHER__";

export type FaqTopicValue = (typeof FAQ_TOPICS)[number]["value"];

const VALID_TOPICS = new Set<string>(FAQ_TOPICS.map((t) => t.value));

export type FaqInput = {
  slug: string;
  question: string;
  answer: string;
  topic: FaqTopicValue;
  customTopic: string;
  serviceSlug: string | null;
  customService: string;
  status: ContentStatus;
  citizendeskPath: string | null;
  citizendeskLabel: string;
  sourceAgency: string;
  sourceUrl: string | null;
  lastReviewedAt: string | null;
  dependsOnCircumstances: boolean;
  circumstanceNote: string;
  sortOrder: number;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function faqTopicLabel(topic: string, customTopic?: string): string {
  if (topic === "OTHER" && customTopic?.trim()) return customTopic.trim();
  return FAQ_TOPICS.find((t) => t.value === topic)?.label ?? "General";
}

export function isSafeInternalPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !/\s/.test(path);
}

export function validateFaqInput(raw: Record<string, unknown>):
  | { ok: true; data: FaqInput }
  | { ok: false; error: string } {
  const question = typeof raw.question === "string" ? raw.question.trim() : "";
  if (question.length < 5 || question.length > 240) {
    return { ok: false, error: "Question must be between 5 and 240 characters." };
  }

  const rawSlug = typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  const slug = rawSlug || slugifyGuideText(question);
  if (!slug || !SLUG_RE.test(slug) || slug.length > 90) {
    return { ok: false, error: "Slug must contain only lowercase letters, numbers, and hyphens." };
  }

  const answer = typeof raw.answer === "string" ? raw.answer.trim() : "";
  if (answer.length < 10 || answer.length > 4000) {
    return { ok: false, error: "Answer must be between 10 and 4000 characters." };
  }

  const topicRaw = typeof raw.topic === "string" ? raw.topic.trim() : "";
  if (!VALID_TOPICS.has(topicRaw)) {
    return { ok: false, error: "Choose a valid Help Center topic." };
  }
  const topic = topicRaw as FaqTopicValue;
  const customTopicRaw = typeof raw.customTopic === "string" ? raw.customTopic.trim().slice(0, 120) : "";
  if (topic === "OTHER" && customTopicRaw.length < 2) {
    return { ok: false, error: "Please enter a custom topic (at least 2 characters)." };
  }
  const customTopic = topic === "OTHER" ? customTopicRaw : "";

  const status = raw.status === "PUBLISHED" ? "PUBLISHED" : raw.status === "DRAFT" ? "DRAFT" : null;
  if (!status) {
    return { ok: false, error: "Choose either Draft or Published status." };
  }

  const serviceSlugRaw = typeof raw.serviceSlug === "string" ? raw.serviceSlug.trim() : "";
  const customServiceRaw = typeof raw.customService === "string" ? raw.customService.trim().slice(0, 160) : "";
  if (serviceSlugRaw === OTHER_SERVICE_VALUE && customServiceRaw.length < 2) {
    return { ok: false, error: "Please enter a custom related service (at least 2 characters)." };
  }
  const serviceSlug = serviceSlugRaw && serviceSlugRaw !== OTHER_SERVICE_VALUE ? serviceSlugRaw : null;
  const customService = serviceSlugRaw === OTHER_SERVICE_VALUE ? customServiceRaw : "";

  const pathRaw = typeof raw.citizendeskPath === "string" ? raw.citizendeskPath.trim() : "";
  if (pathRaw && !isSafeInternalPath(pathRaw)) {
    return { ok: false, error: "CitizenDesk page link must be an internal path starting with /." };
  }
  const citizendeskPath = pathRaw || null;
  const citizendeskLabel = typeof raw.citizendeskLabel === "string" ? raw.citizendeskLabel.trim().slice(0, 100) : "";

  const sourceAgency = typeof raw.sourceAgency === "string" ? raw.sourceAgency.trim().slice(0, 160) : "";
  const sourceUrlRaw = typeof raw.sourceUrl === "string" ? raw.sourceUrl.trim() : "";
  if (sourceUrlRaw && !isValidHttpUrl(sourceUrlRaw)) {
    return { ok: false, error: "Official source URL must start with https:// or http://." };
  }
  const sourceUrl = sourceUrlRaw || null;

  const lastReviewedRaw = typeof raw.lastReviewedAt === "string" ? raw.lastReviewedAt.trim() : "";
  if (lastReviewedRaw && !isValidIsoDay(lastReviewedRaw)) {
    return { ok: false, error: "Last reviewed date must be a valid YYYY-MM-DD date." };
  }
  const lastReviewedAt = lastReviewedRaw || null;

  const dependsOnCircumstances = Boolean(raw.dependsOnCircumstances);
  const circumstanceNote = typeof raw.circumstanceNote === "string" ? raw.circumstanceNote.trim().slice(0, 500) : "";

  const sortOrderRaw = Number(raw.sortOrder ?? 0);
  const sortOrder = Number.isFinite(sortOrderRaw) ? Math.max(0, Math.min(9999, Math.trunc(sortOrderRaw))) : 0;

  return {
    ok: true,
    data: {
      slug,
      question,
      answer,
      topic,
      customTopic,
      serviceSlug,
      customService,
      status,
      citizendeskPath,
      citizendeskLabel,
      sourceAgency,
      sourceUrl,
      lastReviewedAt,
      dependsOnCircumstances,
      circumstanceNote,
      sortOrder,
    },
  };
}
