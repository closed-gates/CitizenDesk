// MODEL: pure rules for Scam Shield matching, complaint routing, status transitions, and letters.
// Import-free so `npm test` runs it directly.

export type LookupKind = "DOMAIN" | "EMAIL" | "PHONE";
export type Verdict = "VERIFIED" | "SCAM";

export type OfficialDomainRow = {
  domain: string;
  includesSubdomains: boolean;
  department: string;
  serviceSlug: string | null;
  lastVerifiedAt: Date;
};

export type OfficialContactRow = {
  kind: "EMAIL" | "PHONE";
  value: string;
  department: string;
  serviceSlug: string | null;
  label: string;
  lastVerifiedAt: Date;
};

export type WatchlistRow = {
  kind: "DOMAIN" | "EMAIL" | "PHONE";
  value: string;
  reason: string;
};

export type ComplaintCategory =
  | "FAKE_WEBSITE"
  | "UNOFFICIAL_AGENT"
  | "BRIBE_DEMAND"
  | "OVERCHARGING"
  | "SERVICE_DELAY"
  | "STAFF_MISCONDUCT"
  | "OTHER";

export type ComplaintStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "INFO_REQUESTED"
  | "RESOLVED"
  | "REJECTED"
  | "WITHDRAWN";

export type ComplaintRoute = "OFFICE" | "DEPARTMENT_GRIEVANCE" | "ADMIN";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export const LOOKUP_LIMIT = 20;
export const LOOKUP_WINDOW_MS = 10 * 60 * 1000;
export const MAX_EVIDENCE_LINKS = 5;
export const MAX_EVIDENCE_FILES = 3;
export const MAX_DESCRIPTION = 4000;
export const MAX_AMOUNT_CENTS = 50_000_000;

const FREE_MAIL = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "mail.com",
  "yandex.com",
  "yandex.ru",
  "zoho.com",
  "gmx.com",
  "gmx.net",
]);

const MULTI_LABEL_SUFFIXES = [".gov.bd", ".org.bd", ".ac.bd", ".edu.bd", ".net.bd", ".mil.bd", ".tv.bd"];

export function isFreeMailDomain(domain: string) {
  return FREE_MAIL.has(domain.toLowerCase());
}

export function registrableDomain(host: string) {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  if (labels.length < 2) return host.toLowerCase();
  const joined = `.${labels.join(".")}`;
  for (const suffix of MULTI_LABEL_SUFFIXES) {
    if (joined === suffix || joined.endsWith(suffix)) {
      const suffixLabels = suffix.slice(1).split(".");
      const need = suffixLabels.length + 1;
      if (labels.length < need) return labels.join(".");
      return labels.slice(labels.length - need).join(".");
    }
  }
  return labels.slice(-2).join(".");
}

export function normalizePhone(raw: string) {
  const digits = raw.replace(/[^\d+]/g, "");
  const only = digits.replace(/\D/g, "");
  if (only.startsWith("880") && only.length >= 13) return only.slice(0, 13);
  if (only.startsWith("0") && only.length === 11) return `880${only.slice(1)}`;
  if (only.length === 10) return `880${only}`;
  return only;
}

export function detectLookupKind(raw: string): Result<{ kind: LookupKind; value: string }> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a website, email address, or phone number." };
  if (trimmed.length > 500) return { ok: false, error: "Keep the check under 500 characters." };

  if (/@/.test(trimmed) || /^mailto:/i.test(trimmed)) {
    const email = trimmed.replace(/^mailto:/i, "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email address." };
    const domain = registrableDomain(email.split("@")[1] ?? "");
    if (!domain.includes(".")) return { ok: false, error: "Enter a valid email address." };
    return { ok: true, data: { kind: "EMAIL", value: email } };
  }

  const phoneCandidate = trimmed.replace(/[\s().-]/g, "");
  if (/^\+?\d{10,15}$/.test(phoneCandidate) || /^(?:\+?88)?0?1[3-9]\d{8}$/.test(phoneCandidate)) {
    const value = normalizePhone(trimmed);
    if (value.length < 10 || value.length > 15) return { ok: false, error: "Enter a valid phone number." };
    return { ok: true, data: { kind: "PHONE", value } };
  }

  let host = trimmed
    .replace(/^https?:\/\//i, "")
    .replace(/^\/\//, "")
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "")
    .replace(/^www\./i, "")
    .trim()
    .toLowerCase();
  if (!host || /[^a-z0-9.-]/.test(host) || !host.includes(".")) {
    return { ok: false, error: "Enter a valid website, domain, email, or phone number." };
  }
  if (host.endsWith(".")) host = host.slice(0, -1);
  return { ok: true, data: { kind: "DOMAIN", value: registrableDomain(host), /* keep full host for subdomain checks via original */ } };
}

// Returns the host used for subdomain checks (not always the registrable domain).
export function extractHost(raw: string) {
  const trimmed = raw.trim().replace(/^https?:\/\//i, "").replace(/^\/\//, "");
  return trimmed
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "")
    .replace(/^www\./i, "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
}

export type LookupMatch = {
  verdict: Verdict;
  kind: LookupKind;
  normalized: string;
  department?: string;
  serviceSlug?: string | null;
  lastVerifiedAt?: Date;
  knownScam?: boolean;
  scamReason?: string;
  message: string;
};

function domainMatchesOfficial(host: string, row: OfficialDomainRow) {
  if (host === row.domain) return true;
  // Subdomains verify only when the admin marked the parent entry.
  if (row.includesSubdomains && host.endsWith(`.${row.domain}`)) return true;
  return false;
}

export function evaluateLookup(input: {
  raw: string;
  domains: OfficialDomainRow[];
  contacts: OfficialContactRow[];
  watchlist: WatchlistRow[];
}): Result<LookupMatch> {
  const detected = detectLookupKind(input.raw);
  if (!detected.ok) return detected;

  const { kind, value } = detected.data;
  const watch = input.watchlist.find((row) => row.kind === kind && row.value === value)
    ?? (kind === "DOMAIN"
      ? input.watchlist.find((row) => row.kind === "DOMAIN" && (value === row.value || extractHost(input.raw).endsWith(`.${row.value}`)))
      : undefined);

  if (kind === "EMAIL") {
    const domain = registrableDomain(value.split("@")[1] ?? "");
    if (isFreeMailDomain(domain)) {
      return {
        ok: true,
        data: {
          verdict: "SCAM",
          kind,
          normalized: value,
          knownScam: !!watch,
          scamReason: watch?.reason,
          message: watch
            ? "This is not a verified official government source. Do not enter personal details or make payments. Reported as a known scam."
            : "This is not a verified official government source. Do not enter personal details or make payments.",
        },
      };
    }
    const contact = input.contacts.find((row) => row.kind === "EMAIL" && row.value === value);
    if (contact) {
      return {
        ok: true,
        data: {
          verdict: "VERIFIED",
          kind,
          normalized: value,
          department: contact.department,
          serviceSlug: contact.serviceSlug,
          lastVerifiedAt: contact.lastVerifiedAt,
          message: "This matches a verified official government contact.",
        },
      };
    }
    return {
      ok: true,
      data: {
        verdict: "SCAM",
        kind,
        normalized: value,
        knownScam: !!watch,
        scamReason: watch?.reason,
        message: watch
          ? "This is not a verified official government source. Do not enter personal details or make payments. Reported as a known scam."
          : "This is not a verified official government source. Do not enter personal details or make payments.",
      },
    };
  }

  if (kind === "PHONE") {
    const contact = input.contacts.find((row) => row.kind === "PHONE" && row.value === value);
    if (contact) {
      return {
        ok: true,
        data: {
          verdict: "VERIFIED",
          kind,
          normalized: value,
          department: contact.department,
          serviceSlug: contact.serviceSlug,
          lastVerifiedAt: contact.lastVerifiedAt,
          message: "This matches a verified official government contact.",
        },
      };
    }
    return {
      ok: true,
      data: {
        verdict: "SCAM",
        kind,
        normalized: value,
        knownScam: !!watch,
        scamReason: watch?.reason,
        message: watch
          ? "This is not a verified official government source. Do not enter personal details or make payments. Reported as a known scam."
          : "This is not a verified official government source. Do not enter personal details or make payments.",
      },
    };
  }

  const host = extractHost(input.raw);
  const official = input.domains.find((row) => domainMatchesOfficial(host, row));
  if (official) {
    return {
      ok: true,
      data: {
        verdict: "VERIFIED",
        kind,
        normalized: registrableDomain(host),
        department: official.department,
        serviceSlug: official.serviceSlug,
        lastVerifiedAt: official.lastVerifiedAt,
        message: "This matches a verified official government source.",
      },
    };
  }

  const known = input.watchlist.find(
    (row) => row.kind === "DOMAIN" && (row.value === registrableDomain(host) || host === row.value || host.endsWith(`.${row.value}`)),
  );
  return {
    ok: true,
    data: {
      verdict: "SCAM",
      kind,
      normalized: registrableDomain(host),
      knownScam: !!known,
      scamReason: known?.reason,
      message: known
        ? "This is not a verified official government source. Do not enter personal details or make payments. Reported as a known scam."
        : "This is not a verified official government source. Do not enter personal details or make payments.",
    },
  };
}

export function normalizeOfficialDomain(raw: string): Result<string> {
  const detected = detectLookupKind(raw.includes("@") ? `https://${raw}` : raw.startsWith("http") ? raw : `https://${raw}`);
  if (!detected.ok) return { ok: false, error: "Enter a valid domain, for example epassport.gov.bd." };
  if (detected.data.kind !== "DOMAIN") return { ok: false, error: "Enter a domain, not an email or phone number." };
  return { ok: true, data: detected.data.value };
}

export function chooseComplaintRoute(input: {
  category: ComplaintCategory;
  officeId: string | null;
  officeDepartment: string | null;
  grievanceOfficeId: string | null;
}): { route: ComplaintRoute; routedOfficeId: string | null } {
  if (input.category === "FAKE_WEBSITE" || input.category === "UNOFFICIAL_AGENT" || input.category === "STAFF_MISCONDUCT") {
    return { route: "ADMIN", routedOfficeId: null };
  }
  if (input.officeId) return { route: "OFFICE", routedOfficeId: input.officeId };
  if (input.grievanceOfficeId) return { route: "DEPARTMENT_GRIEVANCE", routedOfficeId: input.grievanceOfficeId };
  return { route: "ADMIN", routedOfficeId: null };
}

const TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "WITHDRAWN"],
  UNDER_REVIEW: ["INFO_REQUESTED", "RESOLVED", "REJECTED"],
  INFO_REQUESTED: ["UNDER_REVIEW", "RESOLVED", "REJECTED", "WITHDRAWN"],
  RESOLVED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export function canTransitionComplaint(from: ComplaintStatus, to: ComplaintStatus, actor: "citizen" | "staff" | "admin") {
  if (!TRANSITIONS[from].includes(to)) return false;
  if (actor === "citizen") return to === "WITHDRAWN";
  if (actor === "staff") return to !== "WITHDRAWN";
  return true;
}

export function formatComplaintReference(year: number, sequence: number) {
  return `CD-CMP-${year}-${String(sequence).padStart(6, "0")}`;
}

export function validateComplaintInput(raw: {
  category: string;
  description: string;
  incidentOn: string;
  amount?: string;
  today: string;
}): Result<{
  category: ComplaintCategory;
  description: string;
  incidentOn: string;
  amountCents: number | null;
}> {
  const categories: ComplaintCategory[] = [
    "FAKE_WEBSITE",
    "UNOFFICIAL_AGENT",
    "BRIBE_DEMAND",
    "OVERCHARGING",
    "SERVICE_DELAY",
    "STAFF_MISCONDUCT",
    "OTHER",
  ];
  if (!categories.includes(raw.category as ComplaintCategory)) {
    return { ok: false, error: "Choose a complaint category." };
  }
  const description = raw.description.trim();
  if (description.length < 30) return { ok: false, error: "Describe what happened in at least 30 characters." };
  if (description.length > MAX_DESCRIPTION) return { ok: false, error: `Keep the description under ${MAX_DESCRIPTION} characters.` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.incidentOn)) return { ok: false, error: "Choose the date of the incident." };
  if (raw.incidentOn > raw.today) return { ok: false, error: "The incident date cannot be in the future." };
  let amountCents: number | null = null;
  const amountText = (raw.amount ?? "").trim();
  if (amountText) {
    const amount = Number(amountText);
    if (!Number.isFinite(amount) || amount < 0) return { ok: false, error: "Enter a valid amount in taka, or leave it blank." };
    amountCents = Math.round(amount * 100);
    if (amountCents > MAX_AMOUNT_CENTS) return { ok: false, error: "That amount is too large to record here." };
  }
  return {
    ok: true,
    data: {
      category: raw.category as ComplaintCategory,
      description,
      incidentOn: raw.incidentOn,
      amountCents,
    },
  };
}

export function buildComplaintLetters(input: {
  reference: string;
  categoryLabel: string;
  serviceName: string | null;
  officeName: string | null;
  incidentOn: string;
  description: string;
  amountCents: number | null;
  anonymous: boolean;
  citizenName: string;
  citizenEmail: string;
  today: string;
}) {
  const amount =
    input.amountCents === null ? null : `BDT ${(input.amountCents / 100).toLocaleString("en-BD", { minimumFractionDigits: 0 })}`;
  const who = input.anonymous ? "A CitizenDesk user (identity withheld from the receiving office)" : `${input.citizenName} <${input.citizenEmail}>`;
  const en = [
    "To whom it may concern,",
    "",
    `Reference: ${input.reference}`,
    `Date: ${input.today}`,
    "",
    `I am writing to lodge a formal complaint regarding ${input.categoryLabel.toLowerCase()}.`,
    input.serviceName ? `Related service: ${input.serviceName}.` : null,
    input.officeName ? `Related office: ${input.officeName}.` : null,
    `Incident date: ${input.incidentOn}.`,
    amount ? `Amount involved: ${amount}.` : null,
    "",
    "Details:",
    input.description,
    "",
    "I request that this matter be investigated and that I be informed of the outcome using the reference number above.",
    "",
    "Yours faithfully,",
    who,
    "",
    "Generated through CitizenDesk Rights and Complaint Center.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const bn = [
    "বরাবর,",
    "",
    `রেফারেন্স: ${input.reference}`,
    `তারিখ: ${input.today}`,
    "",
    `আমি ${input.categoryLabel} সংক্রান্ত একটি আনুষ্ঠানিক অভিযোগ জমা দিচ্ছি।`,
    input.serviceName ? `সংশ্লিষ্ট সেবা: ${input.serviceName}।` : null,
    input.officeName ? `সংশ্লিষ্ট অফিস: ${input.officeName}।` : null,
    `ঘটনার তারিখ: ${input.incidentOn}।`,
    amount ? `জড়িত অর্থ: ${amount}।` : null,
    "",
    "বিস্তারিত:",
    input.description,
    "",
    "অনুগ্রহ করে বিষয়টি তদন্ত করুন এবং উপরের রেফারেন্স নম্বর দিয়ে আমাকে ফলাফল জানান।",
    "",
    "বিনীত,",
    who,
    "",
    "CitizenDesk Rights and Complaint Center এর মাধ্যমে তৈরি।",
  ]
    .filter((line) => line !== null)
    .join("\n");

  return { en, bn };
}

export const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  FAKE_WEBSITE: "Fake website",
  UNOFFICIAL_AGENT: "Unofficial agent",
  BRIBE_DEMAND: "Bribe demand",
  OVERCHARGING: "Overcharging",
  SERVICE_DELAY: "Service delay or refusal",
  STAFF_MISCONDUCT: "Staff misconduct",
  OTHER: "Other",
};

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  INFO_REQUESTED: "Information requested",
  RESOLVED: "Resolved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};
