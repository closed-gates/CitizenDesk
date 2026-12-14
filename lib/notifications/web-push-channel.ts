// Infrastructure: Web Push sender. Secrets only from env.

// FIXED: Use the namespace import for web-push interop.
import * as webpush from "web-push";
import type { ChannelResult, NotificationChannel, PushSendInput } from "./channel";

export function createWebPushChannel(deps: {
  publicKey: string | undefined;
  privateKey: string | undefined;
  subject: string | undefined;
}): Pick<NotificationChannel, "sendPush"> & { configured: boolean } {
  const configured = Boolean(deps.publicKey && deps.privateKey && deps.subject);
  if (configured) {
    webpush.setVapidDetails(deps.subject!, deps.publicKey!, deps.privateKey!);
  }

  return {
    configured,
    async sendPush(input: PushSendInput): Promise<ChannelResult> {
      if (!configured) {
        return { ok: false, permanent: true, error: "VAPID keys missing." };
      }
      try {
        const result = await webpush.sendNotification(
          {
            endpoint: input.endpoint,
            keys: { p256dh: input.p256dh, auth: input.auth },
          },
          input.payload,
          { TTL: input.ttlSeconds ?? 60 * 60 * 12 },
        );
        return { ok: true, providerMessageId: String(result.statusCode) };
      } catch (error) {
        const status = typeof error === "object" && error && "statusCode" in error ? Number((error as { statusCode: number }).statusCode) : undefined;
        if (status === 404 || status === 410) {
          return { ok: false, status, permanent: true, error: "subscription gone" };
        }
        if (status === 413) {
          return { ok: false, status, permanent: true, error: "payload too large" };
        }
        if (status === 429 || (status !== undefined && status >= 500)) {
          return { ok: false, status, permanent: false, error: `web-push HTTP ${status}` };
        }
        return {
          ok: false,
          status,
          permanent: status === 400 || status === 401 || status === 403,
          error: error instanceof Error ? error.message : "web-push failed",
        };
      }
    },
  };
}

export function createCombinedChannel(email: NotificationChannel, push: Pick<NotificationChannel, "sendPush">): NotificationChannel {
  return {
    sendEmail: (input) => email.sendEmail(input),
    sendPush: (input) => push.sendPush(input),
  };
}
