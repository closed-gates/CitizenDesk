import {
  applyResendWebhookEvent,
  verifyResendWebhookSignature,
  type ResendWebhookEvent,
} from "@/models/resend-webhook";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const ok = verifyResendWebhookSignature(rawBody, {
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signature: request.headers.get("svix-signature")?.split(" ")[0] ?? request.headers.get("webhook-signature"),
  }, process.env.RESEND_WEBHOOK_SECRET);
  if (!ok) return new Response(null, { status: 401 });

  let event: ResendWebhookEvent;
  try {
    event = JSON.parse(rawBody) as ResendWebhookEvent;
  } catch {
    return new Response(null, { status: 400 });
  }

  await applyResendWebhookEvent(event);
  return new Response(null, { status: 204 });
}
