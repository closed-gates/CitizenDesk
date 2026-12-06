import { loadVaultEncryptionKey } from "@/controllers/vault";

export async function GET(_request: Request, { params }: { params: Promise<{ formSlug: string; documentKey: string }> }) {
  const { formSlug, documentKey } = await params;
  const key = await loadVaultEncryptionKey(formSlug, documentKey);
  if (!key) return new Response(null, { status: 404 });
  return Response.json({ key }, { headers: { "Cache-Control": "private, no-store" } });
}
