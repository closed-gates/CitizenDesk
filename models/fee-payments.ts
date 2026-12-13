import { prisma } from "@/lib/db";
import type { SslTransaction } from "@/lib/sslcommerz";
import { isValidatedSslPayment, sslUnpaidStatus } from "./fee-payment-rules";
import type Stripe from "stripe";
import { paymentStatus } from "./fee-payment-rules";

export const ownFeePayment = (id: string, userId: string) =>
  prisma.feePayment.findFirst({ where: { id, userId } });

export const listOwnFeePayments = (userId: string) =>
  prisma.feePayment.findMany({
    where: { userId, OR: [{ stripeSessionId: { not: null } }, { sslCheckoutStartedAt: { not: null } }] }, orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, status: true, totalCents: true, currency: true, createdAt: true },
  });

export const listOwnPendingFeePayments = (userId: string) =>
  prisma.feePayment.findMany({
    where: { userId, OR: [{ provider: "STRIPE", status: "PENDING", stripeSessionId: { not: null } },
      { provider: "SSLCOMMERZ", status: { in: ["PENDING", "EXPIRED"] }, sslSessionId: { not: null } }] },
    orderBy: { createdAt: "desc" },
    select: { id: true, totalCents: true, currency: true, serviceNames: true, status: true },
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
    if (!payment || payment.provider !== "STRIPE") return;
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

export const findSslFeePayment = (id: string) =>
  prisma.feePayment.findFirst({ where: { id, provider: "SSLCOMMERZ" } });

export const claimSslCheckout = async (id: string, userId: string) =>
  (await prisma.feePayment.updateMany({
    where: { id, userId, provider: "SSLCOMMERZ", status: "PENDING", sslCheckoutStartedAt: null },
    data: { sslCheckoutStartedAt: new Date() },
  })).count === 1;

export const releaseSslCheckout = (id: string) => prisma.feePayment.updateMany({
  where: { id, provider: "SSLCOMMERZ", sslSessionId: null, status: "PENDING" },
  data: { sslCheckoutStartedAt: null },
});

export const attachSslCheckout = (id: string, sessionId: string, url: string) =>
  prisma.feePayment.updateMany({
    where: { id, provider: "SSLCOMMERZ", sslSessionId: null },
    data: { sslSessionId: sessionId, sslCheckoutUrl: url },
  });

export async function recordSslPayment(id: string, result: SslTransaction) {
  await prisma.$transaction(async tx => {
    const payment = await tx.feePayment.findFirst({ where: { id, provider: "SSLCOMMERZ", sslCheckoutStartedAt: { not: null } } });
    if (!payment || !isValidatedSslPayment(payment, result)) return;
    const updated = await tx.feePayment.updateMany({
      where: { id, provider: "SSLCOMMERZ", status: { not: "PAID" } },
      data: { status: "PAID", paidAt: new Date(), sslBankTransactionId: result.bank_tran_id },
    });
    if (!updated.count) return;
    await tx.feePaymentEvent.create({
      data: { id: "sslcommerz:paid:" + id, paymentId: id, type: "sslcommerz.validated", outcome: "PAID", occurredAt: new Date() },
    });
  });
}

export async function recordSslUnpaid(id: string, gatewayStatus?: string) {
  const status = sslUnpaidStatus(gatewayStatus);
  if (!status) return;
  await prisma.$transaction(async tx => {
    const updated = await tx.feePayment.updateMany({
      where: { id, provider: "SSLCOMMERZ", status: "PENDING" }, data: { status },
    });
    if (!updated.count) return;
    await tx.feePaymentEvent.create({
      data: { id: "sslcommerz:unpaid:" + id, paymentId: id, type: "sslcommerz." + gatewayStatus, outcome: status, occurredAt: new Date() },
    });
  });
}
