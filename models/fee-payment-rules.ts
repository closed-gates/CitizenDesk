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

export function isValidatedSslPayment(payment: { id: string; totalCents: number; currency: string }, result: {
  tran_id?: string; amount?: string; currency?: string; status?: string; risk_level?: string | number; bank_tran_id?: string;
}) {
  const amount = String(result.amount ?? "").match(/^(\d+)(?:\.(\d{1,2}))?$/);
  return !!amount && Number(amount[1]) * 100 + Number((amount[2] ?? "").padEnd(2, "0")) === payment.totalCents &&
    result.tran_id === payment.id && result.currency === payment.currency &&
    (result.status === "VALID" || result.status === "VALIDATED") &&
    String(result.risk_level) === "0" && !!result.bank_tran_id;
}

export const sslUnpaidStatus = (status?: string) =>
  status === "CANCELLED" ? "EXPIRED" : status === "FAILED" ? "FAILED" : null;
