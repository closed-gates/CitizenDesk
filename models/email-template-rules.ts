// MODEL: email template placeholders, sanitization and validation. No Prisma.

import type { EmailNotificationType } from "./notification-rules";

export type TemplateKey = EmailNotificationType;

const PLACEHOLDER = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;

export const TEMPLATE_PLACEHOLDERS: Record<TemplateKey, readonly string[]> = {
  FORM_ACCEPTED: ["user_name", "service_name", "application_status"],
  PAYMENT_SUCCESSFUL: ["user_name", "amount", "currency", "service_names"],
  APPOINTMENT_CONFIRMED: ["user_name", "service_name", "appointment_date", "appointment_time", "office_name"],
  APPOINTMENT_RESCHEDULED: ["user_name", "service_name", "appointment_date", "appointment_time", "office_name"],
  APPOINTMENT_CANCELLED: ["user_name", "service_name", "appointment_date", "appointment_time", "office_name"],
  APPOINTMENT_REMINDER_24H: ["user_name", "service_name", "appointment_date", "appointment_time", "office_name"],
  APPOINTMENT_REMINDER_2H: ["user_name", "service_name", "appointment_date", "appointment_time", "office_name"],
  APPOINTMENT_REMINDER_DAY_BEFORE: ["user_name", "service_name", "appointment_date", "appointment_time", "office_name"],
  DOCUMENT_EXPIRY_FALLBACK: ["user_name", "document_type", "expiry_date", "reference_masked"],
};

export const DEFAULT_TEMPLATES: Record<TemplateKey, { subject: string; bodyHtml: string }> = {
  FORM_ACCEPTED: {
    subject: "Your {{service_name}} application was accepted",
    bodyHtml: "<p>Hello {{user_name}},</p><p>Your application for <strong>{{service_name}}</strong> was accepted ({{application_status}}).</p>",
  },
  PAYMENT_SUCCESSFUL: {
    subject: "Payment received — {{amount}} {{currency}}",
    bodyHtml: "<p>Hello {{user_name}},</p><p>We received your payment of {{amount}} {{currency}} for {{service_names}}.</p>",
  },
  APPOINTMENT_CONFIRMED: {
    subject: "Appointment confirmed — {{appointment_date}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Your office visit for {{service_name}} is confirmed on {{appointment_date}} at {{appointment_time}} ({{office_name}}). Bring your original documents for biometrics or verification.</p>",
  },
  APPOINTMENT_RESCHEDULED: {
    subject: "Appointment rescheduled — {{appointment_date}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Your office visit for {{service_name}} was moved to {{appointment_date}} at {{appointment_time}} ({{office_name}}). Bring your original documents.</p>",
  },
  APPOINTMENT_CANCELLED: {
    subject: "Appointment cancelled — {{service_name}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Your visit for {{service_name}} at {{office_name}} on {{appointment_date}} at {{appointment_time}} was cancelled.</p>",
  },
  APPOINTMENT_REMINDER_24H: {
    subject: "Reminder: office visit in 24 hours — {{service_name}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Reminder: your office visit for {{service_name}} is at {{office_name}} on {{appointment_date}} at {{appointment_time}} (about 24 hours). Bring your original documents for biometrics or verification.</p>",
  },
  APPOINTMENT_REMINDER_2H: {
    subject: "Reminder: office visit in 2 hours — {{service_name}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Reminder: your office visit for {{service_name}} is at {{office_name}} on {{appointment_date}} at {{appointment_time}}. Bring your original documents.</p>",
  },
  APPOINTMENT_REMINDER_DAY_BEFORE: {
    subject: "Reminder: office visit tomorrow — {{service_name}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Reminder: your office visit for {{service_name}} is tomorrow at {{office_name}} on {{appointment_date}} at {{appointment_time}}. Bring your original documents for biometrics or verification.</p>",
  },
  DOCUMENT_EXPIRY_FALLBACK: {
    subject: "Renew your {{document_type}} — expires {{expiry_date}}",
    bodyHtml:
      "<p>Hello {{user_name}},</p><p>Your {{document_type}} ({{reference_masked}}) expires on {{expiry_date}}. Renew it before it expires.</p>",
  },
};

export function listPlaceholders(html: string): string[] {
  const found = new Set<string>();
  for (const match of html.matchAll(PLACEHOLDER)) found.add(match[1]!.toLowerCase());
  return [...found];
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Strip scripts/event handlers; keep a small safe tag set. */
export function sanitizeAdminHtml(html: string): string {
  let out = html
    .replace(/<\s*(script|iframe|object|embed|link|meta|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|iframe|object|embed|link|meta|style)[^>]*\/?\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
  // Drop tags outside the allow-list by neutralizing unknown opening tags.
  out = out.replace(/<\/?([a-z0-9]+)(\s[^>]*)?>/gi, (full, tag: string) => {
    const allowed = ["p", "br", "strong", "em", "b", "i", "ul", "ol", "li", "a", "span", "div"];
    if (!allowed.includes(tag.toLowerCase())) return escapeHtml(full);
    if (tag.toLowerCase() === "a") {
      const href = /\shref\s*=\s*("([^"]*)"|'([^']*)')/i.exec(full);
      const url = href?.[2] ?? href?.[3] ?? "";
      if (!/^https?:\/\//i.test(url)) return escapeHtml(full);
      return `<a href="${escapeHtml(url)}">`;
    }
    return full.toLowerCase().startsWith("</") ? `</${tag.toLowerCase()}>` : `<${tag.toLowerCase()}>`;
  });
  return out;
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*p\s*>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type TemplateValidation =
  | { ok: true; subject: string; bodyHtml: string; placeholders: string[] }
  | { ok: false; error: string };

export function validateTemplate(
  key: TemplateKey,
  subject: string,
  bodyHtml: string,
): TemplateValidation {
  const sub = subject.trim();
  const body = bodyHtml.trim();
  if (!sub) return { ok: false, error: "Subject cannot be empty." };
  if (!body) return { ok: false, error: "Body cannot be empty." };
  if (/[\r\n]/.test(sub)) return { ok: false, error: "Subject cannot contain line breaks." };

  const allowed = new Set(TEMPLATE_PLACEHOLDERS[key]);
  const used = [...listPlaceholders(sub), ...listPlaceholders(body)];
  for (const name of used) {
    if (!allowed.has(name)) return { ok: false, error: `Unknown placeholder {{${name}}}.` };
  }
  for (const required of allowed) {
    if (!used.includes(required)) {
      return { ok: false, error: `Missing required placeholder {{${required}}}.` };
    }
  }

  const safeBody = sanitizeAdminHtml(body);
  return { ok: true, subject: sub, bodyHtml: safeBody, placeholders: [...allowed] };
}

export function renderTemplate(
  subject: string,
  bodyHtml: string,
  variables: Record<string, string>,
): { subject: string; html: string; text: string } {
  const fill = (input: string, escape: boolean) =>
    input.replace(PLACEHOLDER, (_, name: string) => {
      const raw = variables[name.toLowerCase()] ?? "";
      return escape ? escapeHtml(raw) : raw.replace(/[\r\n]+/g, " ");
    });
  const renderedSubject = fill(subject, false);
  const html = fill(bodyHtml, true);
  return { subject: renderedSubject, html, text: htmlToPlainText(html) };
}
