// MODEL: in-app inbox rows — one per logical event, owned by userId.
import { prisma } from "@/lib/db";
import {
  INBOX_PAGE_SIZE,
  INBOX_PREVIEW_SIZE,
  inAppEventKey,
  inboxCopy,
  isInternalPath,
  provisionalInboxHref,
  pushOpenPath,
  sourceEntityId,
  visibleInboxFilter,
} from "./in-app-notification-rules";
import type { EnqueueInput } from "./notification-outbox";

export type InboxItem = {
  id: string;
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: Date;
  dueAt: Date;
  notificationType: string;
  sourceKind: string;
  sourceId: string;
};

function mapRow(row: {
  id: string;
  title: string;
  body: string;
  href: string;
  readAt: Date | null;
  createdAt: Date;
  dueAt: Date;
  notificationType: string;
  sourceKind: string;
  sourceId: string;
}): InboxItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    href: row.href,
    read: row.readAt !== null,
    createdAt: row.createdAt,
    dueAt: row.dueAt,
    notificationType: row.notificationType,
    sourceKind: row.sourceKind,
    sourceId: row.sourceId,
  };
}

export async function findInAppByEventKey(
  userId: string,
  input: Pick<EnqueueInput, "notificationType" | "sourceKind" | "sourceId" | "dueAt">,
) {
  const eventKey = inAppEventKey({
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    notificationType: input.notificationType,
    dueAtIso: input.dueAt.toISOString(),
  });
  return prisma.inAppNotification.findUnique({
    where: { userId_eventKey: { userId, eventKey } },
    select: { id: true },
  });
}

export async function cancelInAppScheduledForSource(userId: string, sourceKind: string, sourceIdPrefix: string, now = new Date()) {
  const rows = await prisma.inAppNotification.findMany({
    where: { userId, sourceKind, dueAt: { gt: now } },
    select: { id: true, sourceId: true },
  });
  const ids = rows
    .filter((row) => row.sourceId === sourceIdPrefix || row.sourceId.startsWith(`${sourceIdPrefix}:`))
    .map((row) => row.id);
  if (ids.length === 0) return 0;
  const deleted = await prisma.inAppNotification.deleteMany({ where: { id: { in: ids } } });
  return deleted.count;
}

/** Upsert inbox from an outbox enqueue. Safe to call for every channel; duplicates share eventKey. */
export async function recordInAppFromEnqueue(input: EnqueueInput) {
  const copy = inboxCopy(input.notificationType, input.payload);
  const href = provisionalInboxHref({
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    notificationType: input.notificationType,
    payload: input.payload,
  });
  const eventKey = inAppEventKey({
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    notificationType: input.notificationType,
    dueAtIso: input.dueAt.toISOString(),
  });
  const row = await prisma.inAppNotification.upsert({
    where: { userId_eventKey: { userId: input.userId, eventKey } },
    create: {
      userId: input.userId,
      eventKey,
      notificationType: input.notificationType,
      sourceKind: input.sourceKind,
      sourceId: input.sourceId,
      title: copy.title,
      body: copy.body,
      href,
      dueAt: input.dueAt,
    },
    update: { title: copy.title, body: copy.body, href, dueAt: input.dueAt },
    select: { id: true },
  });
  return { ok: true as const, id: row.id, openPath: pushOpenPath(row.id) };
}

export const upsertInAppFromEnqueue = recordInAppFromEnqueue;

export async function countUnreadInApp(userId: string, now = new Date()) {
  return prisma.inAppNotification.count({
    where: { userId, readAt: null, dueAt: { lte: now } },
  });
}

export async function listInAppPreview(userId: string, now = new Date(), take = INBOX_PREVIEW_SIZE) {
  const rows = await prisma.inAppNotification.findMany({
    where: { userId, dueAt: { lte: now } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });
  return rows.map(mapRow);
}

export async function listInAppPage(userId: string, page: number, now = new Date()) {
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  const skip = (safePage - 1) * INBOX_PAGE_SIZE;
  const where = { userId, dueAt: { lte: now } };
  const [total, rows] = await Promise.all([
    prisma.inAppNotification.count({ where }),
    prisma.inAppNotification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: INBOX_PAGE_SIZE,
    }),
  ]);
  return {
    page: safePage,
    pageSize: INBOX_PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / INBOX_PAGE_SIZE)),
    items: rows.map(mapRow),
  };
}

export async function markInAppRead(userId: string, id: string, now = new Date()) {
  const result = await prisma.inAppNotification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: now },
  });
  return result.count > 0;
}

export async function markAllInAppRead(userId: string, now = new Date()) {
  const result = await prisma.inAppNotification.updateMany({
    where: { userId, readAt: null, dueAt: { lte: now } },
    data: { readAt: now },
  });
  return result.count;
}

export async function markAllInAppUnread(userId: string, now = new Date()) {
  const result = await prisma.inAppNotification.updateMany({
    where: { userId, readAt: { not: null }, dueAt: { lte: now } },
    data: { readAt: null },
  });
  return result.count;
}

async function ownedTargetPath(userId: string, sourceKind: string, sourceId: string, provisional: string) {
  const id = sourceEntityId(sourceId);
  if (sourceKind === "application") {
    const app = await prisma.application.findFirst({
      where: { id, userId },
      select: { formSlug: true },
    });
    if (!app) return null;
    return `/forms/${app.formSlug}`;
  }
  if (sourceKind === "appointment") {
    const visit = await prisma.appointment.findFirst({
      where: {
        id,
        userId,
        status: { in: ["SCHEDULED", "CONFIRMED", "DECLINED"] },
        applicationId: { not: null },
        application: { userId },
      },
      select: { id: true },
    });
    return visit ? `/appointments/${visit.id}` : null;
  }
  if (sourceKind === "document") {
    const doc = await prisma.trackedDocument.findFirst({ where: { id, userId }, select: { id: true } });
    return doc ? "/dashboard?section=expiry-reminders" : null;
  }
  if (sourceKind === "complaint") {
    const complaint = await prisma.complaint.findFirst({ where: { id, userId }, select: { id: true } });
    return complaint ? `/complaints/${complaint.id}` : null;
  }
  if (sourceKind === "payment") {
    const payment = await prisma.feePayment.findFirst({ where: { id, userId }, select: { id: true } });
    return payment ? "/fees" : null;
  }
  if (sourceKind === "queue") {
    // Citizens no longer open the office queue; send them to their visits list.
    return "/appointments";
  }
  return isInternalPath(provisional) ? provisional : "/dashboard";
}

export async function openInAppNotification(userId: string, id: string, now = new Date()) {
  const row = await prisma.inAppNotification.findFirst({ where: { id, userId } });
  if (!row) return { ok: false as const, error: "That notification was not found." };
  if (!visibleInboxFilter(row.dueAt, now)) {
    return { ok: false as const, error: "That reminder is not due yet." };
  }
  if (!isInternalPath(row.href)) {
    return { ok: false as const, error: "That link is not available." };
  }
  await markInAppRead(userId, id, now);
  const target = await ownedTargetPath(userId, row.sourceKind, row.sourceId, row.href);
  if (!target) {
    return {
      ok: false as const,
      error: "That item is no longer available. It may have been removed.",
      missing: true as const,
    };
  }
  return { ok: true as const, href: target };
}

export async function inboxSnapshot(userId: string, now = new Date()) {
  const [unreadCount, items] = await Promise.all([
    countUnreadInApp(userId, now),
    listInAppPreview(userId, now),
  ]);
  return { unreadCount, items };
}

