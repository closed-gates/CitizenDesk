// Infrastructure: one send interface for email and push. Fakes used in tests.

export type EmailSendInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
  tags?: Record<string, string>;
};

export type PushSendInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  payload: string;
  ttlSeconds?: number;
};

export type ChannelResult =
  | { ok: true; providerMessageId?: string }
  | { ok: false; status?: number; permanent: boolean; error: string };

export interface NotificationChannel {
  sendEmail(input: EmailSendInput): Promise<ChannelResult>;
  sendPush(input: PushSendInput): Promise<ChannelResult>;
}

export class FakeNotificationChannel implements NotificationChannel {
  emails: EmailSendInput[] = [];
  pushes: PushSendInput[] = [];
  emailResult: ChannelResult = { ok: true, providerMessageId: "fake-email" };
  pushResult: ChannelResult = { ok: true, providerMessageId: "fake-push" };

  async sendEmail(input: EmailSendInput): Promise<ChannelResult> {
    this.emails.push(input);
    return this.emailResult;
  }

  async sendPush(input: PushSendInput): Promise<ChannelResult> {
    this.pushes.push(input);
    return this.pushResult;
  }
}

export function createResendChannel(deps: {
  apiKey: string | undefined;
  from: string | undefined;
  fetchImpl?: typeof fetch;
}): NotificationChannel {
  const fetchImpl = deps.fetchImpl ?? fetch;
  return {
    async sendEmail(input) {
      if (!deps.apiKey || !deps.from) {
        return { ok: false, permanent: true, error: "EMAIL_FROM or RESEND_API_KEY missing." };
      }
      try {
        const response = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${deps.apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": input.idempotencyKey.slice(0, 256),
          },
          body: JSON.stringify({
            from: deps.from,
            to: input.to,
            subject: input.subject,
            html: input.html,
            text: input.text,
          }),
        });
        if (response.ok) {
          const body = (await response.json().catch(() => ({}))) as { id?: string };
          return { ok: true, providerMessageId: body.id };
        }
        const status = response.status;
        const permanent = status === 400 || status === 401 || status === 403 || status === 422;
        const retryable = status === 408 || status === 429 || status >= 500;
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        return {
          ok: false,
          status,
          permanent: permanent || !retryable,
          error: body.message?.trim() || `Resend HTTP ${status}`,
        };
      } catch (error) {
        return { ok: false, permanent: false, error: error instanceof Error ? error.message : "network error" };
      }
    },
    async sendPush() {
      return { ok: false, permanent: true, error: "Push not configured on Resend-only channel." };
    },
  };
}
