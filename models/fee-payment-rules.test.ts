import assert from "node:assert/strict";
import { test } from "node:test";
import { canDeleteCancelledCheckout, isValidatedSslPayment, paymentStatus, sslUnpaidStatus } from "./fee-payment-rules.ts";
import { canPayGovernmentFees } from "./roles.ts";

test("Checkout completion confirms a fee only after Stripe marks it paid", () => {
  assert.equal(paymentStatus("checkout.session.completed", "unpaid"), "PENDING");
  assert.equal(paymentStatus("checkout.session.completed", "no_payment_required"), "PENDING");
  assert.equal(paymentStatus("checkout.session.completed", "paid"), "PAID");
  assert.equal(paymentStatus("checkout.session.async_payment_succeeded", "paid"), "PAID");
  assert.equal(paymentStatus("checkout.session.async_payment_failed", "unpaid"), "FAILED");
  assert.equal(paymentStatus("checkout.session.expired", "unpaid"), "EXPIRED");
});

test("Payment access requires an active citizen account", () => {
  assert.equal(canPayGovernmentFees({ role: "CITIZEN", status: "ACTIVE" }), true);
  assert.equal(canPayGovernmentFees({ role: "CITIZEN", status: "PENDING" }), false);
  assert.equal(canPayGovernmentFees({ role: "ADMIN", status: "ACTIVE" }), false);
});

test("Cancellation only removes an expired, unpaid Checkout session", () => {
  assert.equal(canDeleteCancelledCheckout("expired", "unpaid"), true);
  assert.equal(canDeleteCancelledCheckout("open", "unpaid"), false);
  assert.equal(canDeleteCancelledCheckout("complete", "unpaid"), false);
  assert.equal(canDeleteCancelledCheckout("expired", "paid"), false);
});

test("SSLCOMMERZ confirmation requires matching identity and exact BDT amount with no risk hold", () => {
  const payment = { id: "fee-1", totalCents: 10550, currency: "BDT" };
  const result = { tran_id: "fee-1", amount: "105.50", currency: "BDT", status: "VALID", risk_level: "0", bank_tran_id: "bank-1" };
  assert.equal(isValidatedSslPayment(payment, result), true);
  for (const mismatch of [
    { amount: "10550" }, { amount: "105.501" }, { currency: "USD" }, { status: "FAILED" },
    { tran_id: "fee-2" }, { bank_tran_id: "" }, { risk_level: "1" },
  ]) assert.equal(isValidatedSslPayment(payment, { ...result, ...mismatch }), false);
  assert.equal(sslUnpaidStatus("CANCELLED"), "EXPIRED");
  assert.equal(sslUnpaidStatus("VALID"), null);
});
