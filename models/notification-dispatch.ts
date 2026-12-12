// MODEL: claim due outbox rows and deliver through the injected channel.
import { prisma } from "@/lib/db";
import type { NotificationChannel } from "@/lib/notifications/channel";
import { renderStoredTemplate } from "./email-template";
import {
  claimDueOutbox,
  markOutboxResult,
  shouldSkipClaimedRow,
} from "./notification-outbox";
import { findInAppByEventKey } from "./in-app-notification";
import { pushOpenPath } from "./in-app-notification-rules";
import { shouldSkipForQuietHours, type NotificationType } from "./notification-rules";
import type { TemplateKey } from "./email-template-rules";

function asVars(payload: unknown): Record<string, string> {
  if (!payload || typeof payload !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = String(value);
    }
  }
  return out;
}

export async function runNotificationTick(deps: {
  channel: NotificationChannel;
  workerId: string;
  now?: Date;
  limit?: number;
}) {
  const now = deps.now ?? new Date();
  const job = await prisma.notificationJobRun.create({ data: { startedAt: now } });
  let sent = 0;
  let failed = 0;
  const claimed = await claimDueOutbox(deps.workerId, now, deps.limit ?? 50);

  for (const row of claimed) {
    if (shouldSkipClaimedRow(row, now)) {
      await markOutboxResult(row.id, {
        status: "SKIPPED",
        error: "Stale reminder after downtime or visit passed.",
        attempts: row.attempts,
        now,
      });
      continue;
    }

    const prefs = await prisma.notificationPreference.findUnique({ where: { userId: row.userId } });
    if (
      shouldSkipForQuietHours(
        row.notificationType as NotificationType,
        row.channel,
        now,
        prefs?.timezone ?? "Asia/Dhaka",
        prefs?.quietStartMinute ?? null,
        prefs?.quietEndMinute ?? null,
      )
    ) {
      await markOutboxResult(row.id, {
        status: "PENDING",
        error: "Quiet hours — will retry.",
        attempts: row.attempts,
        now: new Date(now.getTime() + 15 * 60_000),
      });
      // Re-open as pending with delayed nextAttemptAt via direct update:
      await prisma.notificationOutbox.update({
        where: { id: row.id },
        data: {
          status: "PENDING",
          nextAttemptAt: new Date(now.getTime() + 15 * 60_000),
          lockedAt: null,
          lockedBy: null,
        },
      });
      continue;
    }

    if (row.channel === "EMAIL") {
      const email = String(asVars(row.payload).email ?? "");
      if (!email) {
        await markOutboxResult(row.id, { status: "SKIPPED", error: "No email on profile.", attempts: row.attempts, now });
        continue;
      }
      const suppressed = await prisma.emailSuppression.findUnique({ where: { email: email.toLowerCase() } });
      if (suppressed) {
        await markOutboxResult(row.id, { status: "SKIPPED", error: `Suppressed: ${suppressed.reason}`, attempts: row.attempts, now });
        continue;
      }

      let subject = row.renderedSubject;
      let html = row.renderedHtml;
      let text = row.renderedText;
      let templateVersionId = row.templateVersionId;
      if (!subject || !html || !text) {
        const key = (row.templateKey ?? row.notificationType) as TemplateKey;
        const rendered = await renderStoredTemplate(key, asVars(row.payload));
        subject = rendered.subject;
        html = rendered.html;
        text = rendered.text;
        templateVersionId = rendered.templateVersionId;
      }

      const result = await deps.channel.sendEmail({
        to: email,
        subject: subject!,
        html: html!,
        text: text!,
        idempotencyKey: row.uniqueKey,
      });
      if (result.ok) {
        sent += 1;
        await markOutboxResult(row.id, {
          status: "SENT",
          providerMessageId: result.providerMessageId ?? null,
          renderedSubject: subject,
          renderedHtml: html,
          renderedText: text,
          templateVersionId,
          attempts: row.attempts,
          now,
        });
      } else {
        failed += 1;
        await markOutboxResult(row.id, {
          status: result.permanent ? "FAILED" : "FAILED",
          error: result.error,
          renderedSubject: subject,
          renderedHtml: html,
          renderedText: text,
          templateVersionId,
          attempts: row.attempts,
          now,
        });
        if (result.permanent) {
          await prisma.notificationOutbox.update({
            where: { id: row.id },
            data: { nextAttemptAt: new Date("2099-01-01T00:00:00Z") },
          });
        }
      }
      continue;
    }

    // PUSH
    if (prefs && prefs.pushEnabled === false) {
      await markOutboxResult(row.id, { status: "SKIPPED", error: "Push disabled.", attempts: row.attempts, now });
      continue;
    }
    const subs = await prisma.pushSubscription.findMany({ where: { userId: row.userId } });
    if (subs.length === 0) {
      await markOutboxResult(row.id, { status: "SKIPPED", error: "No push subscription.", attempts: row.attempts, now });
      continue;
    }
    const inbox = await findInAppByEventKey(row.userId, {
      notificationType: row.notificationType as NotificationType,
      sourceKind: row.sourceKind,
      sourceId: row.sourceId,
      dueAt: row.dueAt,
    });
    const openUrl = inbox ? pushOpenPath(inbox.id) : "/dashboard";
    const payload = JSON.stringify({
      title: asVars(row.payload).title ?? row.notificationType,
      body: asVars(row.payload).body ?? asVars(row.payload).document_type ?? "CitizenDesk update",
      data: { url: openUrl, inAppId: inbox?.id ?? "" },
    });
    let anyOk = false;
    let lastError = "";
    for (const sub of subs) {
      const result = await deps.channel.sendPush({
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
        payload,
      });
      if (result.ok) anyOk = true;
      else {
        lastError = result.error;
        if (result.status === 404 || result.status === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => undefined);
        }
      }
    }
    if (anyOk) {
      sent += 1;
      await markOutboxResult(row.id, { status: "SENT", attempts: row.attempts, now });
    } else {
      failed += 1;
      await markOutboxResult(row.id, { status: "FAILED", error: lastError || "Push failed.", attempts: row.attempts, now });
    }
  }

  await prisma.notificationJobRun.update({
    where: { id: job.id },
    data: { finishedAt: new Date(), claimed: claimed.length, sent, failed },
  });
  return { claimed: claimed.length, sent, failed, jobId: job.id };
}
