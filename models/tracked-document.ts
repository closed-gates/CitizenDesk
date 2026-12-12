// MODEL: citizen-owned expiry documents and renewal cycles.
import { prisma } from "@/lib/db";
import type { TrackedDocumentType } from "@/lib/generated/prisma/client";
import {
  enqueueNotification,
  cancelOutboxForCycle,
} from "./notification-outbox";
import {
  expiryOffsets,
  expiryReminderDueAt,
  hashReference,
  maskReference,
  validateDocumentDates,
  type DocumentKind,
} from "./notification-rules";
import { randomUUID } from "node:crypto";

export type DocumentInput = {
  userId: string;
  type: DocumentKind;
  title: string;
  reference: string;
  issueOn: string;
  expiryOn: string;
};

async function scheduleExpiry(doc: {
  id: string;
  userId: string;
  type: DocumentKind;
  title: string;
  referenceMasked: string;
  expiryOn: Date;
  cycleId: string;
}) {
  const prefs = await prisma.notificationPreference.findUnique({ where: { userId: doc.userId } });
  const timezone = prefs?.timezone ?? "Asia/Dhaka";
  const sendHour = prefs?.sendHour ?? 9;
  const expiryOn = doc.expiryOn.toISOString().slice(0, 10);
  for (const offset of expiryOffsets(doc.type)) {
    const dueAt = expiryReminderDueAt(expiryOn, offset, timezone, sendHour);
    if (!dueAt) continue;
    await enqueueNotification({
      userId: doc.userId,
      channel: "PUSH",
      notificationType: "DOCUMENT_EXPIRY",
      sourceKind: "document",
      sourceId: doc.id,
      cycleId: doc.cycleId,
      dueAt,
      payload: {
        document_type: doc.title || doc.type,
        expiry_date: expiryOn,
        reference_masked: doc.referenceMasked,
        offset_days: offset,
      },
    });
    if (prefs?.emailExpiryFallback) {
      await enqueueNotification({
        userId: doc.userId,
        channel: "EMAIL",
        notificationType: "DOCUMENT_EXPIRY_FALLBACK",
        sourceKind: "document",
        sourceId: doc.id,
        cycleId: doc.cycleId,
        dueAt,
        payload: {
          document_type: doc.title || doc.type,
          expiry_date: expiryOn,
          reference_masked: doc.referenceMasked,
        },
        templateKey: "DOCUMENT_EXPIRY_FALLBACK",
      });
    }
  }
}

export async function listTrackedDocuments(userId: string) {
  return prisma.trackedDocument.findMany({
    where: { userId, status: { in: ["ACTIVE", "EXPIRED"] } },
    orderBy: { expiryOn: "asc" },
  });
}

export async function createTrackedDocument(input: DocumentInput) {
  const title = input.title.trim();
  if (title.length < 2) return { ok: false as const, error: "Give the document a short title." };
  const dateError = validateDocumentDates(input.issueOn, input.expiryOn);
  if (dateError) return { ok: false as const, error: dateError };
  const reference = input.reference.trim();
  if (!reference) return { ok: false as const, error: "Reference number is required." };
  const cycleId = randomUUID();
  const row = await prisma.trackedDocument.create({
    data: {
      userId: input.userId,
      type: input.type as TrackedDocumentType,
      title,
      referenceMasked: maskReference(reference),
      referenceHash: hashReference(reference),
      issueOn: new Date(`${input.issueOn}T00:00:00Z`),
      expiryOn: new Date(`${input.expiryOn}T00:00:00Z`),
      cycleId,
    },
  });
  await scheduleExpiry({
    id: row.id,
    userId: row.userId,
    type: input.type,
    title: row.title,
    referenceMasked: row.referenceMasked,
    expiryOn: row.expiryOn,
    cycleId: row.cycleId,
  });
  return { ok: true as const, row };
}

export async function renewTrackedDocument(userId: string, id: string, input: Omit<DocumentInput, "userId" | "type"> & { type?: DocumentKind }) {
  const current = await prisma.trackedDocument.findFirst({ where: { id, userId } });
  if (!current) return { ok: false as const, error: "Document not found." };
  await cancelOutboxForCycle(current.cycleId);
  await prisma.trackedDocument.update({
    where: { id },
    data: { status: "RENEWED" },
  });
  return createTrackedDocument({
    userId,
    type: (input.type ?? current.type) as DocumentKind,
    title: input.title,
    reference: input.reference,
    issueOn: input.issueOn,
    expiryOn: input.expiryOn,
  });
}

export async function deleteTrackedDocument(userId: string, id: string) {
  const current = await prisma.trackedDocument.findFirst({ where: { id, userId } });
  if (!current) return { ok: false as const, error: "Document not found." };
  await cancelOutboxForCycle(current.cycleId);
  await prisma.trackedDocument.update({ where: { id }, data: { status: "ARCHIVED" } });
  return { ok: true as const };
}

export async function updateTrackedDocument(
  userId: string,
  id: string,
  input: { title: string; reference: string; issueOn: string; expiryOn: string },
) {
  const current = await prisma.trackedDocument.findFirst({ where: { id, userId, status: "ACTIVE" } });
  if (!current) return { ok: false as const, error: "Document not found." };
  const dateError = validateDocumentDates(input.issueOn, input.expiryOn);
  if (dateError) return { ok: false as const, error: dateError };
  await cancelOutboxForCycle(current.cycleId);
  const cycleId = randomUUID();
  const row = await prisma.trackedDocument.update({
    where: { id },
    data: {
      title: input.title.trim(),
      referenceMasked: maskReference(input.reference),
      referenceHash: hashReference(input.reference),
      issueOn: new Date(`${input.issueOn}T00:00:00Z`),
      expiryOn: new Date(`${input.expiryOn}T00:00:00Z`),
      cycleId,
    },
  });
  await scheduleExpiry({
    id: row.id,
    userId: row.userId,
    type: row.type as DocumentKind,
    title: row.title,
    referenceMasked: row.referenceMasked,
    expiryOn: row.expiryOn,
    cycleId,
  });
  return { ok: true as const, row };
}
