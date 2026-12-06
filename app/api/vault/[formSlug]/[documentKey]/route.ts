import { loadEncryptedVaultFile } from "@/controllers/vault";

export async function GET(_request: Request, { params }: { params: Promise<{ formSlug: string; documentKey: string }> }) {
  const { formSlug, documentKey } = await params;
  const file = await loadEncryptedVaultFile(formSlug, documentKey);
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Blob([file.bytes.slice().buffer as ArrayBuffer]), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(file.fileName)}.encrypted"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
