import Stripe from "stripe";

export function stripeTestSettings() {
  const key = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key?.startsWith("sk_test_") || !webhookSecret?.startsWith("whsec_")) return null;

  const origin = URL.parse(process.env.STRIPE_APP_URL ?? "");
  if (!origin || origin.username || origin.password ||
      (origin.protocol !== "https:" && !(origin.protocol === "http:" && origin.hostname === "localhost"))) return null;

  return { stripe: new Stripe(key, { maxNetworkRetries: 2, timeout: 15_000 }), webhookSecret, origin: origin.origin };
}
