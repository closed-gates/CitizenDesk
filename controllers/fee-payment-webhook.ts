import type Stripe from "stripe";
import { stripeTestSettings } from "@/lib/stripe";
import { stripeFeeEvents } from "@/models/fee-payment-rules";
import { recordStripeFeeEvent } from "@/models/fee-payments";
import { notifyPaymentPendingOrFailed, notifyPaymentSuccessful } from "@/models/notification-events";

export async function receiveFeePaymentWebhook(request: Request) {
  const settings = stripeTestSettings();
  if (!settings) return new Response(null, { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response(null, { status: 400 });

  let event: Stripe.Event;
  try {
    event = settings.stripe.webhooks.constructEvent(await request.text(), signature, settings.webhookSecret);
  } catch {
    return new Response(null, { status: 400 });
  }

  if (stripeFeeEvents.some((type) => type === event.type) && event.data.object.object === "checkout.session") {
    const recorded = await recordStripeFeeEvent(event, event.data.object);
    if (recorded?.status === "PAID") {
      const amount = (recorded.totalCents / 100).toFixed(2);
      await notifyPaymentSuccessful({
        userId: recorded.userId,
        paymentId: recorded.paymentId,
        amount,
        currency: recorded.currency.toUpperCase(),
        serviceNames: recorded.serviceNames.join(", "),
      });
    } else if (recorded?.status === "FAILED") {
      await notifyPaymentPendingOrFailed({
        userId: recorded.userId,
        paymentId: recorded.paymentId,
        kind: "PAYMENT_FAILED",
        detail: "Your fee payment did not complete.",
      });
    } else if (recorded?.status === "PENDING") {
      await notifyPaymentPendingOrFailed({
        userId: recorded.userId,
        paymentId: recorded.paymentId,
        kind: "PAYMENT_PENDING",
        detail: "Your fee payment is still pending.",
      });
    }
  }
  return new Response(null, { status: 204 });
}
