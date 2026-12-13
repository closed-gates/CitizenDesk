// MODEL: citizen-owned expiry documents and renewal cycles.
import { prisma } from "@/lib/db";
import type { TrackedDocumentType } from "@/lib/generated/prisma/client";
import { cancelInAppScheduledForSource } from "./in-app-notification";
import { notifyInAppOnly } from "./notification-events";
import { enqueueNotification, cancelOutboxForCycle } from "./notification-outbox";
import {
  documentExpiryReminderCopy,
  expiryOffsets,
  expiryReminderDueAt,
  formatExpiryDateLabel,
  hashReference,
  maskReference,
  validateDocumentDates,
  type DocumentKind,
} from "./notification-rules";
import {
  documentKindForService,
  isOtherTrackedService,
  isTrackableServiceSlug,
  reminderOffsetSummary,
  TRACKABLE_SERVICE_DEADLINES,
  validateOtherServiceName,
} from "./tracked-document-rules";
import { randomUUID } from "node:crypto";

export type DocumentInput = {
  userId: string;
  serviceSlug: string;
  otherServiceName?: string;
  reference: string;
  issueOn: string;
  expiryOn: string;
};

export async function listTrackableServicesForDocuments() {
  const slugs = Object.keys(TRACKABLE_SERVICE_DEADLINES);
  const rows = await prisma.service.findMany({
    where: { slug: { in: slugs }, archived: false, form: { isNot: null } },
    orderBy: { name: "asc" },
    select: { slug: true, name: true, summary: true },
  });
  return rows.map((row) => {
    const rule = TRACKABLE_SERVICE_DEADLINES[row.slug]!;
    return {
      slug: row.slug,
      name: row.name,
      summary: row.summary,
      validity: rule.validity,
      reminders: reminderOffsetSummary(rule.kind),
    };
  });
}

async function scheduleExpiry(doc: {
  id: string;
  userId: string;
  serviceSlug: string | null;
  type: DocumentKind;
  title: string;
  referenceMasked: string;
  expiryOn: Date;
  cycleId: string;
}) {
  const [prefs, profile] = await Promise.all([
    prisma.notificationPreference.findUnique({ where: { userId: doc.userId } }),
    prisma.profile.findUnique({ where: { userId: doc.userId }, select: { name: true } }),
  ]);
  const timezone = prefs?.timezone ?? "Asia/Dhaka";
  const sendHour = prefs?.sendHour ?? 9;
  const expiryOn = doc.expiryOn.toISOString().slice(0, 10);
  const documentType = doc.title || doc.type;
  const expiryLabel = formatExpiryDateLabel(expiryOn);
  for (const offset of expiryOffsets(doc.type)) {
    const dueAt = expiryReminderDueAt(expiryOn, offset, timezone, sendHour);
    if (!dueAt) continue;
    const copy = documentExpiryReminderCopy({ documentType, expiryOn, offsetDays: offset });
    await notifyInAppOnly({
      userId: doc.userId,
      notificationType: "DOCUMENT_EXPIRY",
      sourceKind: "document",
      sourceId: `${doc.id}:${offset}`,
      cycleId: doc.cycleId,
      dueAt,
      payload: {
        title: copy.title,
        body: copy.body,
        document_type: documentType,
        expiry_date: expiryLabel,
        reference_masked: doc.referenceMasked,
        offset_days: offset,
        form_slug: doc.serviceSlug ?? undefined,
      },
    });
    if (prefs?.emailExpiryFallback) {
      await enqueueNotification({
        userId: doc.userId,
        channel: "EMAIL",
        notificationType: "DOCUMENT_EXPIRY_FALLBACK",
        sourceKind: "document",
        sourceId: `${doc.id}:${offset}`,
        cycleId: doc.cycleId,
        dueAt,
        payload: {
          user_name: profile?.name ?? "Citizen",
          document_type: documentType,
          expiry_date: expiryLabel,
          reference_masked: doc.referenceMasked,
          title: copy.title,
          body: copy.body,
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
  const serviceSlug = input.serviceSlug.trim();
  const other = isOtherTrackedService(serviceSlug);
  if (!other && !isTrackableServiceSlug(serviceSlug)) {
    return {
      ok: false as const,
      error: "Choose a listed service, or Others if yours is not on the list.",
    };
  }
  const kind = documentKindForService(serviceSlug);
  if (!kind) return { ok: false as const, error: "That service cannot be tracked for expiry." };

  let title: string;
  let storedSlug: string | null;
  if (other) {
    const nameError = validateOtherServiceName(input.otherServiceName ?? "");
    if (nameError) return { ok: false as const, error: nameError };
    title = (input.otherServiceName ?? "").trim().replace(/\s+/g, " ");
    storedSlug = null;
  } else {
    const service = await prisma.service.findFirst({
      where: { slug: serviceSlug, archived: false, form: { isNot: null } },
      select: { name: true },
    });
    if (!service) return { ok: false as const, error: "That service is no longer listed on CitizenDesk." };
    title = service.name;
    storedSlug = serviceSlug;
  }

  const dateError = validateDocumentDates(input.issueOn, input.expiryOn);
  if (dateError) return { ok: false as const, error: dateError };
  const reference = input.reference.trim();
  if (!reference) return { ok: false as const, error: "Reference number is required." };
  const cycleId = randomUUID();
  const row = await prisma.trackedDocument.create({
    data: {
      userId: input.userId,
      serviceSlug: storedSlug,
      type: kind as TrackedDocumentType,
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
    serviceSlug: storedSlug,
    type: kind,
    title: row.title,
    referenceMasked: row.referenceMasked,
    expiryOn: row.expiryOn,
    cycleId: row.cycleId,
  });
  return { ok: true as const, row };
}

export async function renewTrackedDocument(userId: string, id: string, input: Omit<DocumentInput, "userId">) {
  const current = await prisma.trackedDocument.findFirst({ where: { id, userId } });
  if (!current) return { ok: false as const, error: "Document not found." };
  await cancelOutboxForCycle(current.cycleId);
  await cancelInAppScheduledForSource(userId, "document", id);
  await prisma.trackedDocument.update({
    where: { id },
    data: { status: "RENEWED" },
  });
  const slug = input.serviceSlug || current.serviceSlug || "";
  return createTrackedDocument({
    userId,
    serviceSlug: slug || "others",
    otherServiceName: slug ? input.otherServiceName : current.title,
    reference: input.reference,
    issueOn: input.issueOn,
    expiryOn: input.expiryOn,
  });
}

export async function deleteTrackedDocument(userId: string, id: string) {
  const current = await prisma.trackedDocument.findFirst({ where: { id, userId } });
  if (!current) return { ok: false as const, error: "Document not found." };
  await cancelOutboxForCycle(current.cycleId);
  await cancelInAppScheduledForSource(userId, "document", id);
  await prisma.trackedDocument.update({ where: { id }, data: { status: "ARCHIVED" } });
  return { ok: true as const };
}

export async function updateTrackedDocument(
  userId: string,
  id: string,
  input: { reference: string; issueOn: string; expiryOn: string },
) {
  const current = await prisma.trackedDocument.findFirst({ where: { id, userId, status: "ACTIVE" } });
  if (!current) return { ok: false as const, error: "Document not found." };
  const dateError = validateDocumentDates(input.issueOn, input.expiryOn);
  if (dateError) return { ok: false as const, error: dateError };
  await cancelOutboxForCycle(current.cycleId);
  await cancelInAppScheduledForSource(userId, "document", id);
  const cycleId = randomUUID();
  const row = await prisma.trackedDocument.update({
    where: { id },
    data: {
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
    serviceSlug: row.serviceSlug,
    type: row.type as DocumentKind,
    title: row.title,
    referenceMasked: row.referenceMasked,
    expiryOn: row.expiryOn,
    cycleId,
  });
  return { ok: true as const, row };
}
