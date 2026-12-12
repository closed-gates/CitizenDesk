import { createResendChannel } from "@/lib/notifications/channel";
import { createCombinedChannel, createWebPushChannel } from "@/lib/notifications/web-push-channel";
import { ensureDefaultEmailTemplates } from "@/models/email-template";
import { runNotificationTick } from "@/models/notification-dispatch";

export async function runProtectedNotificationCron(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || header !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureDefaultEmailTemplates();
  const email = createResendChannel({
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.EMAIL_FROM || process.env.RESEND_FROM,
  });
  const push = createWebPushChannel({
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT,
  });
  const result = await runNotificationTick({
    channel: createCombinedChannel(email, push),
    workerId: `cron-${Date.now()}`,
  });
  return Response.json(result);
}
