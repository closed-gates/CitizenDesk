// MODEL: verify and apply Resend delivery / bounce / complaint webhooks.
import { prisma } from "@/lib/db";
import { verifyResendWebhookSignature } from "./resend-webhook-rules";

export { verifyResendWebhookSignature };

export type ResendWebhookEvent = {
  type: string;
  created_at?: string;
  data?: {
    email_id?: string;
    to?: string[] | string;
    bounce?: { message?: string };
    [key: string]: unknown;
  };
};

function firstRecipient(to: string[] | string | undefined): string | null {
  if (!to) return null;
  if (typeof to === "string") return to.toLowerCase();
  return to[0]?.toLowerCase() ?? null;
}

export async function applyResendWebhookEvent(event: ResendWebhookEvent) {
  const emailId = event.data?.email_id;
  const providerEventId = `${event.type}:${emailId ?? "none"}:${event.created_at ?? ""}`;
  const existing = await prisma.notificationDeliveryLog.findUnique({ where: { providerEventId } });
  if (existing) return { ok: true as const, duplicate: true as const };

  const outbox = emailId
    ? await prisma.notificationOutbox.findFirst({ where: { providerMessageId: emailId } })
    : null;

  if (event.type === "email.delivered" && outbox) {
    await prisma.$transaction([
      prisma.notificationOutbox.update({ where: { id: outbox.id }, data: { status: "DELIVERED" } }),
      prisma.notificationDeliveryLog.create({
        data: { outboxId: outbox.id, status: "DELIVERED", providerEventId, detail: event.type },
      }),
    ]);
    return { ok: true as const };
  }

  if ((event.type === "email.bounced" || event.type === "email.complained") && outbox) {
    const email = firstRecipient(event.data?.to);
    await prisma.$transaction([
      prisma.notificationOutbox.update({ where: { id: outbox.id }, data: { status: "BOUNCED" } }),
      prisma.notificationDeliveryLog.create({
        data: {
          outboxId: outbox.id,
          status: "BOUNCED",
          providerEventId,
          detail: event.type,
        },
      }),
      ...(email
        ? [
            prisma.emailSuppression.upsert({
              where: { email },
              create: { email, reason: event.type === "email.bounced" ? "bounced" : "complained" },
              update: { reason: event.type === "email.bounced" ? "bounced" : "complained", at: new Date() },
            }),
          ]
        : []),
    ]);
    return { ok: true as const };
  }

  if (outbox) {
    await prisma.notificationDeliveryLog.create({
      data: { outboxId: outbox.id, status: outbox.status, providerEventId, detail: event.type },
    });
  }
  return { ok: true as const, ignored: true as const };
}
