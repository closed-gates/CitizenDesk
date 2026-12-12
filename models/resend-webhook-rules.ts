// MODEL: pure Resend webhook signature checks (no database).
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyResendWebhookSignature(
  rawBody: string,
  headers: { id?: string | null; timestamp?: string | null; signature?: string | null },
  secret: string | undefined,
  now = Date.now(),
): boolean {
  if (!secret || !headers.id || !headers.timestamp || !headers.signature) return false;
  const ts = Number(headers.timestamp);
  if (!Number.isFinite(ts)) return false;
  // Reject stamps older than 5 minutes (replay window).
  if (Math.abs(now / 1000 - ts) > 300) return false;
  const payload = `${headers.id}.${headers.timestamp}.${rawBody}`;
  const expected = createHmac("sha256", secret).update(payload).digest("base64");
  const provided = headers.signature.replace(/^v1,/, "").trim();
  try {
    const a = Buffer.from(expected);
    const b = Buffer.from(provided);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
