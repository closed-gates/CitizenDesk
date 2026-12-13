"use server";
import { initSslFeeCheckout } from "./fee-sslcommerz-checkout";
import { redirect } from "next/navigation";
import Stripe from "stripe";
import { stripeTestSettings } from "@/lib/stripe";
import { canPayGovernmentFees } from "@/models/roles";
import { attachCheckout, ownFeePayment } from "@/models/fee-payments";
import { requireProfile } from "./session";

export async function startFeeCheckout(_previous: string | null, form: FormData) {
  const profile = await requireProfile();
  if (!canPayGovernmentFees(profile)) return "Sign in with an active citizen account to pay.";
  const id = form.get("id");
  if (typeof id !== "string" || !/^[a-z0-9-]{1,64}$/i.test(id)) return "Choose a fee estimate first.";

  const payment = await ownFeePayment(id, profile.userId);
  if (!payment) return "This payment could not be found.";
  const path = `/fees/payments/${payment.id}`;
  if (payment.status !== "PENDING") redirect(path);
  if (payment.provider === "SSLCOMMERZ") {
    const result = await initSslFeeCheckout(payment, profile, form);
    if (result.url) redirect(result.url);
    return result.error ?? "Checkout could not open.";
  }
  const settings = stripeTestSettings();
  if (!settings) return "Legacy Stripe checkout is unavailable.";

  const created = Math.floor(payment.createdAt.getTime() / 1000);
  const now = Math.floor(Date.now() / 1000);
  if (!payment.stripeSessionId && now - created >= 30 * 60) {
    return "This estimate expired. Calculate a new estimate to start a payment.";
  }

  let checkoutUrl: string | null;
  try {
    const session = payment.stripeSessionId
      ? await settings.stripe.checkout.sessions.retrieve(payment.stripeSessionId)
      : await settings.stripe.checkout.sessions.create({
          mode: "payment",
          adaptive_pricing: { enabled: false },
          expires_at: created + 65 * 60,
          client_reference_id: payment.id,
          metadata: { feePaymentId: payment.id },
          success_url: settings.origin + path,
          cancel_url: settings.origin + path,
          line_items: [{
            quantity: 1,
            price_data: {
              currency: payment.currency.toLowerCase(),
              unit_amount: payment.totalCents,
              product_data: { name: "CitizenDesk government fees (test)" },
            },
          }],
        }, { idempotencyKey: `citizendesk-fee-${payment.id}` });
    await attachCheckout(payment.id, session.id);
    checkoutUrl = session.status === "open" ? session.url : null;
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError && error.code === "amount_too_small") {
      return "This total is below your Stripe account’s minimum charge. To test Checkout, calculate an estimate with a higher total.";
    }
    return "Stripe Checkout could not open. Try again in a moment.";
  }
  redirect(checkoutUrl ?? path);
}
