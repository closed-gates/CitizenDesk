// MODEL: rules for files citizens upload. Import-free so `npm test` can run it directly.
// The file type is read from the file's first bytes, never from its name or the browser's claim.

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const SIGNATURES: [string, string, number[]][] = [
  ["application/pdf", "pdf", [0x25, 0x50, 0x44, 0x46]], // %PDF
  ["image/jpeg", "jpg", [0xff, 0xd8, 0xff]],
  ["image/png", "png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
];

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export function checkUpload(bytes: Uint8Array): Result<{ contentType: string; extension: string }> {
  if (bytes.length === 0) return { ok: false, error: "Choose a file to upload." };
  if (bytes.length > MAX_UPLOAD_BYTES)
    return { ok: false, error: "Files can be at most 5 MB. Scan at a lower resolution." };
  const match = SIGNATURES.find(([, , signature]) => signature.every((byte, i) => bytes[i] === byte));
  if (!match) return { ok: false, error: "Upload a PDF, JPG or PNG file." };
  return { ok: true, data: { contentType: match[0], extension: match[1] } };
}

// A name that is safe to show and to use in a download header.
export const cleanFileName = (name: string) =>
  name
    .replace(/[^\p{L}\p{M}\p{N}._\- ]+/gu, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || "document";
