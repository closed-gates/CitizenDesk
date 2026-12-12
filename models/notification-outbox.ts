// MODEL: notification outbox enqueue, cancel, claim and status updates.
import { prisma } from "@/lib/db";
import { Prisma, type NotificationChannelKind, type NotificationDeliveryStatus } from "@/lib/generated/prisma/client";
import { recordInAppFromEnqueue } from "./in-app-notification";
import {
  allowsChannel,
  isStaleReminder,
  nextBackoffSeconds,
  uniqueNotificationKey,
  type Channel,
  type NotificationType,
} from "./notification-rules";

export type EnqueueInput = {
  userId: string;
  channel: Channel;
  notificationType: NotificationType;
  sourceKind: string;
  sourceId: string;
  cycleId?: string | null;
  dueAt: Date;
  payload: Record<string, unknown>;
  templateKey?: string | null;
};

export async function enqueueNotification(input: EnqueueInput) {
  if (!allowsChannel(input.notificationType, input.channel)) {
    return { ok: false as const, error: `${input.notificationType} cannot use ${input.channel}.` };
  }
  const uniqueKey = uniqueNotificationKey({
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    notificationType: input.notificationType,
    dueAtIso: input.dueAt.toISOString(),
    channel: input.channel,
    recipientKey: input.userId,
  });
  try {
    const row = await prisma.notificationOutbox.create({
      data: {
        uniqueKey,
        userId: input.userId,
        channel: input.channel as NotificationChannelKind,
        notificationType: input.notificationType,
        sourceKind: input.sourceKind,
        sourceId: input.sourceId,
        cycleId: input.cycleId ?? null,
        dueAt: input.dueAt,
        payload: input.payload as Prisma.InputJsonValue,
        templateKey: (input.templateKey as never) ?? null,
        status: "PENDING",
        nextAttemptAt: input.dueAt,
      },
      select: { id: true, uniqueKey: true },
    });
    await recordInAppFromEnqueue(input);
    return { ok: true as const, row };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await recordInAppFromEnqueue(input);
      return { ok: true as const, duplicate: true as const };
    }
    throw error;
  }
}

export async function cancelOutboxForCycle(cycleId: string, types?: string[]) {
  return prisma.notificationOutbox.updateMany({
    where: {
      cycleId,
      status: { in: ["PENDING", "FAILED"] },
      ...(types ? { notificationType: { in: types } } : {}),
    },
    data: { status: "CANCELLED", lockedAt: null, lockedBy: null },
  });
}

export async function claimDueOutbox(workerId: string, now: Date, limit = 50) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "NotificationOutbox"
      WHERE status IN ('PENDING', 'FAILED')
        AND "nextAttemptAt" <= ${now}
        AND "dueAt" <= ${now}
        AND ("lockedAt" IS NULL OR "lockedAt" < ${new Date(now.getTime() - 5 * 60_000)})
      ORDER BY "dueAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${limit}
    `;
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    await tx.notificationOutbox.updateMany({
      where: { id: { in: ids } },
      data: { status: "SENDING", lockedAt: now, lockedBy: workerId },
    });
    return tx.notificationOutbox.findMany({ where: { id: { in: ids } } });
  });
}

export async function markOutboxResult(
  id: string,
  result: {
    status: NotificationDeliveryStatus;
    error?: string | null;
    providerMessageId?: string | null;
    renderedSubject?: string | null;
    renderedHtml?: string | null;
    renderedText?: string | null;
    templateVersionId?: string | null;
    attempts: number;
    now: Date;
  },
) {
  const retry =
    result.status === "FAILED"
      ? {
          status: "FAILED" as const,
          nextAttemptAt: new Date(result.now.getTime() + nextBackoffSeconds(result.attempts) * 1000),
          attempts: result.attempts + 1,
        }
      : {
          status: result.status,
          attempts: result.attempts + (result.status === "SENT" || result.status === "SKIPPED" ? 1 : 0),
        };

  await prisma.$transaction([
    prisma.notificationOutbox.update({
      where: { id },
      data: {
        ...retry,
        lockedAt: null,
        lockedBy: null,
        lastError: result.error ?? null,
        providerMessageId: result.providerMessageId ?? undefined,
        renderedSubject: result.renderedSubject ?? undefined,
        renderedHtml: result.renderedHtml ?? undefined,
        renderedText: result.renderedText ?? undefined,
        templateVersionId: result.templateVersionId ?? undefined,
      },
    }),
    prisma.notificationDeliveryLog.create({
      data: {
        outboxId: id,
        status: result.status,
        detail: result.error ?? null,
      },
    }),
  ]);
}

export function shouldSkipClaimedRow(
  row: {
    notificationType: string;
    dueAt: Date;
    payload: unknown;
  },
  now: Date,
): boolean {
  const visitAtRaw = typeof row.payload === "object" && row.payload && "visitAt" in row.payload
    ? String((row.payload as { visitAt?: string }).visitAt ?? "")
    : "";
  const visitAt = visitAtRaw ? new Date(visitAtRaw) : null;
  return isStaleReminder({
    type: row.notificationType as NotificationType,
    dueAt: row.dueAt,
    now,
    visitAt: visitAt && !Number.isNaN(visitAt.getTime()) ? visitAt : null,
  });
}

export async function listUpcomingAndFailed(limit = 100) {
  return prisma.notificationOutbox.findMany({
    where: { status: { in: ["PENDING", "FAILED", "SENDING"] } },
    orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    take: limit,
  });
}

export async function retryOutbox(id: string, now = new Date()) {
  return prisma.notificationOutbox.updateMany({
    where: { id, status: { in: ["FAILED", "SKIPPED"] } },
    data: { status: "PENDING", nextAttemptAt: now, lockedAt: null, lockedBy: null, lastError: null },
  });
}
