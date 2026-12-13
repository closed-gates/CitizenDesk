// MODEL: editable email templates with version history.
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import type { EmailTemplateKey } from "@/lib/generated/prisma/client";
import {
  DEFAULT_TEMPLATES,
  TEMPLATE_PLACEHOLDERS,
  renderTemplate,
  validateTemplate,
  type TemplateKey,
} from "./email-template-rules";

export async function ensureDefaultEmailTemplates(actorId = "system") {
  for (const key of Object.keys(DEFAULT_TEMPLATES) as TemplateKey[]) {
    const existing = await prisma.emailTemplate.findUnique({ where: { key: key as EmailTemplateKey } });
    if (existing) continue;
    const def = DEFAULT_TEMPLATES[key];
    const token = randomUUID();
    await prisma.emailTemplate.create({
      data: {
        key: key as EmailTemplateKey,
        subject: def.subject,
        bodyHtml: def.bodyHtml,
        version: 1,
        updatedBy: actorId,
        updateToken: token,
        versions: {
          create: {
            version: 1,
            subject: def.subject,
            bodyHtml: def.bodyHtml,
            changedBy: actorId,
            note: "Default seed",
          },
        },
      },
    });
  }
}

export async function listEmailTemplates() {
  await ensureDefaultEmailTemplates();
  return prisma.emailTemplate.findMany({ orderBy: { key: "asc" } });
}

export async function getEmailTemplate(key: TemplateKey) {
  await ensureDefaultEmailTemplates();
  return prisma.emailTemplate.findUniqueOrThrow({
    where: { key: key as EmailTemplateKey },
    include: { versions: { orderBy: { version: "desc" }, take: 20 } },
  });
}

export async function updateEmailTemplate(input: {
  key: TemplateKey;
  subject: string;
  bodyHtml: string;
  updateToken: string;
  actorId: string;
}) {
  const validated = validateTemplate(input.key, input.subject, input.bodyHtml);
  if (!validated.ok) return { ok: false as const, error: validated.error };

  const current = await prisma.emailTemplate.findUnique({ where: { key: input.key as EmailTemplateKey } });
  if (!current) return { ok: false as const, error: "Template not found." };
  if (current.updateToken !== input.updateToken) {
    return { ok: false as const, error: "Another admin changed this template. Reload and try again." };
  }

  const nextVersion = current.version + 1;
  const token = randomUUID();
  const row = await prisma.emailTemplate.update({
    where: { key: input.key as EmailTemplateKey },
    data: {
      subject: validated.subject,
      bodyHtml: validated.bodyHtml,
      version: nextVersion,
      updatedBy: input.actorId,
      updateToken: token,
      versions: {
        create: {
          version: nextVersion,
          subject: validated.subject,
          bodyHtml: validated.bodyHtml,
          changedBy: input.actorId,
        },
      },
    },
  });
  return { ok: true as const, row };
}

export async function restoreEmailTemplateVersion(key: TemplateKey, version: number, actorId: string, updateToken: string) {
  const current = await prisma.emailTemplate.findUnique({ where: { key: key as EmailTemplateKey } });
  if (!current) return { ok: false as const, error: "Template not found." };
  if (current.updateToken !== updateToken) {
    return { ok: false as const, error: "Another admin changed this template. Reload and try again." };
  }
  const snap = await prisma.emailTemplateVersion.findUnique({
    where: { key_version: { key: key as EmailTemplateKey, version } },
  });
  if (!snap) return { ok: false as const, error: "Version not found." };
  return updateEmailTemplate({
    key,
    subject: snap.subject,
    bodyHtml: snap.bodyHtml,
    updateToken,
    actorId,
  });
}

export async function resetEmailTemplateToDefault(key: TemplateKey, actorId: string, updateToken: string) {
  const def = DEFAULT_TEMPLATES[key];
  if (!def) return { ok: false as const, error: "Unknown template." };
  return updateEmailTemplate({
    key,
    subject: def.subject,
    bodyHtml: def.bodyHtml,
    updateToken,
    actorId,
  });
}

export function previewEmailTemplate(key: TemplateKey, subject: string, bodyHtml: string, variables: Record<string, string>) {
  const validated = validateTemplate(key, subject, bodyHtml);
  if (!validated.ok) return validated;
  return { ok: true as const, ...renderTemplate(validated.subject, validated.bodyHtml, variables), placeholders: [...TEMPLATE_PLACEHOLDERS[key]] };
}

export async function renderStoredTemplate(key: TemplateKey, variables: Record<string, string>) {
  const template = await getEmailTemplate(key);
  const rendered = renderTemplate(template.subject, template.bodyHtml, variables);
  const version = await prisma.emailTemplateVersion.findUnique({
    where: { key_version: { key: key as EmailTemplateKey, version: template.version } },
  });
  return {
    ...rendered,
    templateVersionId: version?.id ?? null,
    templateKey: key,
  };
}
