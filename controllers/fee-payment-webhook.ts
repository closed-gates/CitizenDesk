import type Stripe from "stripe";
import { stripeTestSettings } from "@/lib/stripe";
import { stripeFeeEvents } from "@/models/fee-payment-rules";
import { recordStripeFeeEvent } from "@/models/fee-payments";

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

  if (stripeFeeEvents.some(type => type === event.type) && event.data.object.object === "checkout.session") {
    await recordStripeFeeEvent(event, event.data.object);
  }
  return new Response(null, { status: 204 });
}
