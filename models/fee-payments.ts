import { prisma } from "@/lib/db";
import type Stripe from "stripe";
import { paymentStatus } from "./fee-payment-rules";

export const ownFeePayment = (id: string, userId: string) =>
  prisma.feePayment.findFirst({ where: { id, userId } });

export const listOwnFeePayments = (userId: string) =>
  prisma.feePayment.findMany({
    where: { userId, stripeSessionId: { not: null } }, orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, status: true, totalCents: true, currency: true, createdAt: true },
  });

export const listOwnPendingFeePayments = (userId: string) =>
  prisma.feePayment.findMany({
    where: { userId, status: "PENDING", stripeSessionId: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { id: true, totalCents: true, currency: true, serviceNames: true },
  });

export async function attachCheckout(id: string, sessionId: string) {
  const updated = await prisma.feePayment.updateMany({
    where: { id, OR: [{ stripeSessionId: null }, { stripeSessionId: sessionId }] },
    data: { stripeSessionId: sessionId },
  });
  if (!updated.count) throw new Error("Checkout session conflict");
}

export async function recordStripeFeeEvent(event: Stripe.Event, session: Stripe.Checkout.Session) {
  const id = session.metadata?.feePaymentId;
  if (!id || session.client_reference_id !== id || event.livemode || session.livemode) return;

  return await prisma.$transaction(async tx => {
    const payment = await tx.feePayment.findUnique({ where: { id } });
    if (!payment) return;
    if (payment.totalCents !== session.amount_total || payment.currency.toLowerCase() !== session.currency ||
        (payment.stripeSessionId && payment.stripeSessionId !== session.id)) {
      throw new Error("Stripe session does not match the fee payment");
    }

    const updated = await tx.feePayment.updateMany({
      where: { id, OR: [{ stripeSessionId: null }, { stripeSessionId: session.id }] },
      data: { stripeSessionId: session.id },
    });
    if (!updated.count) throw new Error("Checkout session conflict");

    const status = paymentStatus(event.type, session.payment_status);
    const inserted = await tx.feePaymentEvent.createMany({
      data: { id: event.id, paymentId: id, type: event.type, outcome: status, occurredAt: new Date(event.created * 1000) },
      skipDuplicates: true,
    });
    if (!inserted.count || status === "PENDING") return;

    if (status === "PAID" && typeof session.payment_intent !== "string") {
      throw new Error("Paid session is missing a payment intent");
    }
    await tx.feePayment.updateMany({
      where: { id, status: status === "PAID" ? { not: "PAID" } : "PENDING" },
      data: status === "PAID"
        ? { status, paidAt: new Date(event.created * 1000), stripeIntentId: session.payment_intent as string }
        : { status },
    });
    return { paymentId: id, userId: payment.userId, status, totalCents: payment.totalCents, currency: payment.currency, serviceNames: payment.serviceNames };
  });
}

export type FeePayment = NonNullable<Awaited<ReturnType<typeof ownFeePayment>>>;
