import assert from "node:assert/strict";
import { test } from "node:test";
import { canDeleteCancelledCheckout, parseCancellationReason, paymentStatus } from "./fee-payment-rules.ts";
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

test("Cancellation reasons are trimmed and must contain 1 to 500 characters", () => {
  assert.equal(parseCancellationReason("  Duplicate payment  "), "Duplicate payment");
  assert.equal(parseCancellationReason(" \n "), null);
  assert.equal(parseCancellationReason(null), null);
  assert.equal(parseCancellationReason("x".repeat(500))?.length, 500);
  assert.equal(parseCancellationReason("x".repeat(501)), null);
});
