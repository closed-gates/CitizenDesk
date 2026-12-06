// MODEL: encrypted citizen-owned files. Call only after the controller has checked ownership.
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { prisma } from "@/lib/db";
import { BUCKET, storage } from "@/lib/storage";

async function deleteObject(key: string) {
  await storage.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function listVaultDocuments(userId: string) {
  const rows = await prisma.vaultDocument.findMany({
    where: { userId, deletedAt: null }, orderBy: { uploadedAt: "desc" },
    select: { id: true, userId: true, formSlug: true, documentKey: true, fileName: true, contentType: true, size: true, salt: true, iv: true, uploadedAt: true },
  });
  return rows.map(row => ({
    ...row,
    url: `/api/vault/${encodeURIComponent(row.formSlug)}/${encodeURIComponent(row.documentKey)}`,
    keyUrl: `/api/vault/key/${encodeURIComponent(row.formSlug)}/${encodeURIComponent(row.documentKey)}`,
  }));
}

export async function encryptedVaultFile(userId: string, formSlug: string, documentKey: string) {
  const row = await prisma.vaultDocument.findFirst({ where: { userId, formSlug, documentKey, deletedAt: null } });
  if (!row) return null;
  const result = await storage.send(new GetObjectCommand({ Bucket: BUCKET, Key: row.storageKey }));
  if (!result.Body) return null;
  return { bytes: await result.Body.transformToByteArray(), fileName: row.fileName };
}

export function wrappedVaultKey(userId: string, formSlug: string, documentKey: string) {
  return prisma.vaultDocument.findFirst({
    where: { userId, formSlug, documentKey, deletedAt: null }, select: { wrappedKey: true },
  }).then(row => row?.wrappedKey ?? null);
}

export async function listCitizenDocumentKeys(userId: string, formSlug: string) {
  const [vault, applications] = await Promise.all([
    prisma.vaultDocument.findMany({ where: { userId, formSlug, deletedAt: null }, select: { documentKey: true } }),
    prisma.applicationDocument.findMany({ where: { application: { userId, formSlug } }, select: { documentKey: true } }),
  ]);
  return [...new Set([...vault, ...applications].map(document => document.documentKey))];
}

export async function citizenHasDocument(userId: string, formSlug: string, documentKey: string) {
  const [vault, application] = await Promise.all([
    prisma.vaultDocument.findFirst({ where: { userId, formSlug, documentKey, deletedAt: null }, select: { id: true } }),
    prisma.applicationDocument.findFirst({ where: { documentKey, application: { userId, formSlug } }, select: { id: true } }),
  ]);
  return !!vault || !!application;
}

export async function storeVaultDocument(input: {
  userId: string; formSlug: string; documentKey: string; fileName: string; contentType: string;
  size: number; salt: string; iv: string; bytes: Uint8Array;
  wrappedKey: string;
}) {
  const { bytes, ...data } = input;
  const storageKey = `vault/${input.userId}/${input.formSlug}/${input.documentKey}-${randomUUID()}.bin`;
  await storage.send(new PutObjectCommand({ Bucket: BUCKET, Key: storageKey, Body: bytes, ContentType: "application/octet-stream" }));
  const where = { userId_formSlug_documentKey: { userId: input.userId, formSlug: input.formSlug, documentKey: input.documentKey } };
  const previous = await prisma.vaultDocument.findUnique({ where });
  try {
    await prisma.vaultDocument.upsert({
      where,
      create: { ...data, storageKey },
      update: { fileName: input.fileName, contentType: input.contentType, size: input.size, salt: input.salt, iv: input.iv, wrappedKey: input.wrappedKey, storageKey, uploadedAt: new Date(), deletedAt: null },
    });
  } catch (error) {
    await deleteObject(storageKey).catch(() => {});
    throw error;
  }
  if (previous) await deleteObject(previous.storageKey);
}

export async function removeVaultDocument(userId: string, formSlug: string, documentKey: string) {
  const where = { userId_formSlug_documentKey: { userId, formSlug, documentKey } };
  const previous = await prisma.vaultDocument.findUnique({ where });
  if (!previous) return;
  await prisma.vaultDocument.update({ where, data: { deletedAt: new Date() } });
}

// Remove document types retired by staff. This also clears files if a service is withdrawn.
export async function removeVaultDocumentTypes(formSlug: string, keys?: string[]) {
  const rows = await prisma.vaultDocument.findMany({ where: { formSlug, ...(keys ? { documentKey: { in: keys } } : {}) } });
  if (!rows.length) return;
  await prisma.vaultDocument.deleteMany({ where: { id: { in: rows.map(row => row.id) } } });
  await Promise.all(rows.map(row => deleteObject(row.storageKey)));
}

export async function listVaultDocumentsForRecovery() {
  const rows = await prisma.vaultDocument.findMany({
    where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" },
    select: { id: true, userId: true, formSlug: true, documentKey: true, fileName: true, size: true, wrappedKey: true, uploadedAt: true, deletedAt: true },
  });
  const profiles = await prisma.profile.findMany({ where: { userId: { in: [...new Set(rows.map(row => row.userId))] } }, select: { userId: true, name: true, email: true } });
  const people = new Map(profiles.map(profile => [profile.userId, profile]));
  return rows.map(({ wrappedKey, ...row }) => ({
    ...row, citizen: people.get(row.userId) ?? { name: "Unknown citizen", email: "—" }, recoverable: !!wrappedKey,
  }));
}

export async function restoreDeletedVaultDocument(userId: string, formSlug: string, documentKey: string) {
  const row = await prisma.vaultDocument.findFirst({ where: { userId, formSlug, documentKey, deletedAt: { not: null }, wrappedKey: { not: null } } });
  if (!row) return false;
  await storage.send(new HeadObjectCommand({ Bucket: BUCKET, Key: row.storageKey }));
  const restored = await prisma.vaultDocument.updateMany({ where: { id: row.id, deletedAt: { not: null } }, data: { deletedAt: null } });
  return restored.count === 1;
}

export async function recordVaultRecovery(input: { adminId: string; citizenId: string; formSlug: string; documentKey: string; reason: string }) {
  await prisma.vaultRecoveryAudit.create({ data: input });
}

export type VaultDocumentView = Awaited<ReturnType<typeof listVaultDocuments>>[number];
