import { createSslCheckout, sslcommerzSettings } from "@/lib/sslcommerz";
import { attachSslCheckout, claimSslCheckout, releaseSslCheckout, type FeePayment } from "@/models/fee-payments";

export async function initSslFeeCheckout(payment: FeePayment, profile: {
  userId: string; name: string; email: string;
}, form: FormData) {
  const settings = sslcommerzSettings();
  if (!settings) return { error: "SSLCOMMERZ sandbox is unavailable." };
  if (payment.sslCheckoutUrl) return { url: payment.sslCheckoutUrl };

  if (payment.sslCheckoutStartedAt) {
    return { error: "SSLCOMMERZ has not returned a checkout link for this payment. Check its status before creating another payment." };
  }

  const phone = String(form.get("phone") ?? "").trim();
  const address = String(form.get("address") ?? "").trim();
  const city = String(form.get("city") ?? "").trim();
  const division = String(form.get("division") ?? "").trim();
  const postcode = String(form.get("postcode") ?? "").trim();
  if (!/^[+0-9() -]{7,20}$/.test(phone) || !/^\d{4}$/.test(postcode) ||
      [address, city, division].some(value => !value || value.length > 50)) {
    return { error: "Enter a valid billing phone number, address, city, division, and four-digit postcode." };
  }

  if (!await claimSslCheckout(payment.id, profile.userId)) {
    return { error: "Checkout has already been requested. Reopen the payment to check its status." };
  }

  try {
    const checkout = await createSslCheckout(settings, payment, {
      name: profile.name, email: profile.email, phone, address, city, division, postcode,
    });
    if (!checkout) {
      await releaseSslCheckout(payment.id);
      return { error: "SSLCOMMERZ rejected the checkout request. Check the billing details and try again." };
    }
    await attachSslCheckout(payment.id, checkout.sessionId, checkout.url);
    return { url: checkout.url };
  } catch {
    return { error: "SSLCOMMERZ could not confirm checkout initiation. Check the payment status before trying again." };
  }
}
