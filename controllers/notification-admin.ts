"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import {
  ensureDefaultEmailTemplates,
  getEmailTemplate,
  listEmailTemplates,
  previewEmailTemplate,
  resetEmailTemplateToDefault,
  restoreEmailTemplateVersion,
  updateEmailTemplate,
} from "@/models/email-template";
import type { TemplateKey } from "@/models/email-template-rules";
import { TEMPLATE_PLACEHOLDERS } from "@/models/email-template-rules";
import { listUpcomingAndFailed, retryOutbox } from "@/models/notification-outbox";
import { isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";

async function requireAdmin() {
  const profile = await requireProfile();
  if (!isActiveAdmin(profile)) notFound();
  return profile;
}

export async function loadNotificationAdminPage() {
  const profile = await requireAdmin();
  await ensureDefaultEmailTemplates(profile.userId);
  return {
    name: profile.name,
    email: profile.email,
    templates: await listEmailTemplates(),
    outbox: await listUpcomingAndFailed(80),
  };
}

export async function loadEmailTemplateEditor(key: string) {
  const profile = await requireAdmin();
  const template = await getEmailTemplate(key as TemplateKey);
  return {
    name: profile.name,
    email: profile.email,
    template,
    placeholders: [...TEMPLATE_PLACEHOLDERS[key as TemplateKey]],
  };
}

export type EmailTemplateWriteResult =
  | { ok: true; subject: string; bodyHtml: string; updateToken: string; version: number }
  | { ok: false; error: string };

function templateWriteResult(
  result: Awaited<ReturnType<typeof updateEmailTemplate>>,
): EmailTemplateWriteResult {
  if (!result.ok) return { ok: false, error: result.error };
  return {
    ok: true,
    subject: result.row.subject,
    bodyHtml: result.row.bodyHtml,
    updateToken: result.row.updateToken,
    version: result.row.version,
  };
}

export async function saveEmailTemplateAction(formData: FormData): Promise<EmailTemplateWriteResult> {
  const profile = await requireAdmin();
  const key = String(formData.get("key") ?? "") as TemplateKey;
  const result = await updateEmailTemplate({
    key,
    subject: String(formData.get("subject") ?? ""),
    bodyHtml: String(formData.get("bodyHtml") ?? ""),
    updateToken: String(formData.get("updateToken") ?? ""),
    actorId: profile.userId,
  });
  if (result.ok) {
    revalidatePath("/notifications/admin");
    revalidatePath(`/notifications/admin/templates/${key}`);
  }
  return templateWriteResult(result);
}

export async function restoreEmailTemplateAction(formData: FormData): Promise<EmailTemplateWriteResult> {
  const profile = await requireAdmin();
  const key = String(formData.get("key") ?? "") as TemplateKey;
  const version = Number(formData.get("version") ?? 0);
  const result = await restoreEmailTemplateVersion(
    key,
    version,
    profile.userId,
    String(formData.get("updateToken") ?? ""),
  );
  if (result.ok) revalidatePath(`/notifications/admin/templates/${key}`);
  return templateWriteResult(result);
}

export async function resetEmailTemplateAction(formData: FormData): Promise<EmailTemplateWriteResult> {
  const profile = await requireAdmin();
  const key = String(formData.get("key") ?? "") as TemplateKey;
  const result = await resetEmailTemplateToDefault(key, profile.userId, String(formData.get("updateToken") ?? ""));
  if (result.ok) {
    revalidatePath("/notifications/admin");
    revalidatePath(`/notifications/admin/templates/${key}`);
  }
  return templateWriteResult(result);
}

export async function previewEmailTemplateAction(formData: FormData) {
  await requireAdmin();
  const key = String(formData.get("key") ?? "") as TemplateKey;
  const sample: Record<string, string> = {};
  for (const name of TEMPLATE_PLACEHOLDERS[key] ?? []) {
    sample[name] = String(formData.get(`var_${name}`) ?? `sample_${name}`);
  }
  return previewEmailTemplate(key, String(formData.get("subject") ?? ""), String(formData.get("bodyHtml") ?? ""), sample);
}

export async function sendTestEmailTemplateAction(formData: FormData): Promise<void> {
  const profile = await requireAdmin();
  const key = String(formData.get("key") ?? "") as TemplateKey;
  const sample: Record<string, string> = { user_name: profile.name };
  for (const name of TEMPLATE_PLACEHOLDERS[key] ?? []) {
    sample[name] = String(formData.get(`var_${name}`) ?? sample[name] ?? `sample_${name}`);
  }
  const preview = previewEmailTemplate(
    key,
    String(formData.get("subject") ?? ""),
    String(formData.get("bodyHtml") ?? ""),
    sample,
  );
  if (!preview.ok) throw new Error(preview.error);
  const { createResendChannel } = await import("@/lib/notifications/channel");
  const channel = createResendChannel({
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.EMAIL_FROM || process.env.RESEND_FROM,
  });
  const result = await channel.sendEmail({
    to: profile.email,
    subject: `[test] ${preview.subject}`,
    html: preview.html,
    text: preview.text,
    idempotencyKey: `test:${key}:${profile.userId}:${Date.now()}`,
  });
  if (!result.ok) throw new Error(result.error);
}

export async function retryNotificationAction(formData: FormData): Promise<void> {
  await requireAdmin();
  await retryOutbox(String(formData.get("id") ?? ""));
  revalidatePath("/notifications/admin");
}
