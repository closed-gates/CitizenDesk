export const stripeFeeEvents = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
] as const;

export function paymentStatus(event: string, paymentStatus: string) {
  if (event === "checkout.session.expired") return "EXPIRED";
  if (event === "checkout.session.async_payment_failed") return "FAILED";
  if (paymentStatus === "paid") return "PAID";
  return "PENDING";
}

export function canDeleteCancelledCheckout(status: string | null, paymentStatus: string) {
  return status === "expired" && paymentStatus === "unpaid";
}

export function parseCancellationReason(value: unknown) {
  if (typeof value !== "string") return null;
  const reason = value.trim();
  return reason && reason.length <= 500 ? reason : null;
}
