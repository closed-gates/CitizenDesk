// MODEL: files citizens upload with an application, stored in the private bucket. Callers must have
// checked access first (the citizen who owns the application, or its reviewers): these functions
// take an application id and trust it.
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@/lib/db";
import { BUCKET, storage } from "@/lib/storage";

const LINK_SECONDS = 600;

export const listDocuments = (applicationId: string) =>
  prisma.applicationDocument.findMany({ where: { applicationId }, orderBy: { uploadedAt: "asc" } });

async function deleteObject(storageKey: string) {
  // shortcut: a failed delete leaves an orphaned file in the bucket, never a broken record;
  // add a periodic sweep of keys with no row if this shows up in the bucket logs.
  await storage.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: storageKey })).catch((error) => {
    console.error("Could not delete stored file", storageKey, error);
  });
}

// Stores the file, then points the record at it, then removes the file it replaced, so a failure
// at any step never leaves the application without its last good upload.
export async function storeDocument(
  applicationId: string,
  documentKey: string,
  file: { bytes: Uint8Array; contentType: string; extension: string; fileName: string },
) {
  const storageKey = `applications/${applicationId}/${documentKey}-${randomUUID()}.${file.extension}`;
  await storage.send(
    new PutObjectCommand({ Bucket: BUCKET, Key: storageKey, Body: file.bytes, ContentType: file.contentType }),
  );
  const previous = await prisma.applicationDocument.findUnique({
    where: { applicationId_documentKey: { applicationId, documentKey } },
  });
  const data = { fileName: file.fileName, contentType: file.contentType, size: file.bytes.length, storageKey };
  await prisma.applicationDocument.upsert({
    where: { applicationId_documentKey: { applicationId, documentKey } },
    update: { ...data, uploadedAt: new Date() },
    create: { applicationId, documentKey, ...data },
  });
  if (previous) await deleteObject(previous.storageKey);
}

export async function removeDocument(applicationId: string, documentKey: string) {
  const document = await prisma.applicationDocument.findUnique({
    where: { applicationId_documentKey: { applicationId, documentKey } },
  });
  if (!document) return;
  await prisma.applicationDocument.delete({ where: { id: document.id } });
  await deleteObject(document.storageKey);
}

// On submit: drop uploads for documents the final answers no longer need (a marriage certificate
// after switching to "Single"), so reviewers see exactly the documents that apply.
export async function removeDocumentsExcept(applicationId: string, keep: string[]) {
  const stale = await prisma.applicationDocument.findMany({
    where: { applicationId, documentKey: { notIn: keep } },
  });
  await prisma.applicationDocument.deleteMany({ where: { id: { in: stale.map((d) => d.id) } } });
  await Promise.all(stale.map((d) => deleteObject(d.storageKey)));
}

// The uploaded documents with a link that works for 10 minutes. Opening a link needs no login,
// so only call this for someone already allowed to see the application.
export async function documentsWithLinks(applicationId: string) {
  const documents = await listDocuments(applicationId);
  return Promise.all(
    documents.map(async ({ documentKey, fileName, contentType, size, uploadedAt, storageKey }) => ({
      documentKey,
      fileName,
      size,
      uploadedAt,
      url: await getSignedUrl(
        storage,
        new GetObjectCommand({
          Bucket: BUCKET,
          Key: storageKey,
          ResponseContentType: contentType,
          ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        }),
        { expiresIn: LINK_SECONDS },
      ),
    })),
  );
}

export type UploadedDocument = Awaited<ReturnType<typeof documentsWithLinks>>[number];
