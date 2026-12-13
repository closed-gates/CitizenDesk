import { prisma } from "@/lib/db";

export async function requestFeeCancellation(id: string, userId: string) {
  return prisma.$transaction(async tx => {
    const where = { id, userId, OR: [
      { provider: "STRIPE" as const, status: "PENDING" as const, stripeSessionId: { not: null } },
      { provider: "SSLCOMMERZ" as const, status: { in: ["PENDING" as const, "EXPIRED" as const] }, sslSessionId: { not: null } },
    ] };
    const current = await tx.feePayment.findFirst({ where, select: { status: true } });
    if (!current) return false;
    // Lock the pending payment while the department assignments are recorded.
    const locked = await tx.feePayment.updateMany({ where: { ...where, status: current.status }, data: { status: current.status } });
    if (!locked.count) return false;
    if (await tx.feeCancellation.findFirst({ where: { paymentId: id } })) return true;
    const payment = await tx.feePayment.findFirst({
      where,
    });
    if (!payment) return false;

    // Older payments contain service names rather than department snapshots.
    const departments = payment.departments.length ? payment.departments : await (async () => {
      const services = await tx.service.findMany({
        where: { name: { in: payment.serviceNames } },
        select: { name: true, form: { select: { department: true } } },
      });
      return payment.serviceNames.map(name => {
        const matches = services.filter(service => service.name === name);
        return matches.length === 1 ? matches[0].form?.department : undefined;
      });
    })();
    if (!departments.length || departments.some(department => !department)) return false;

    await tx.feeCancellation.createMany({
      data: [...new Set(departments)].map(department => ({ paymentId: id, department: department! })),
      skipDuplicates: true,
    });
    return true;
  });
}

export const ownFeeCancellationIds = async (paymentIds: string[]) =>
  (await prisma.feeCancellation.findMany({
    where: { paymentId: { in: paymentIds } }, select: { paymentId: true }, distinct: ["paymentId"],
  })).map(row => row.paymentId);

export async function listFeeCancellationQueue(department: string) {
  const requests = await prisma.feeCancellation.findMany({ where: { department, completedAt: null } });
  const payments = await prisma.feePayment.findMany({
    where: { id: { in: requests.map(request => request.paymentId) }, status: { in: ["PENDING", "EXPIRED"] } },
    select: { id: true, totalCents: true, currency: true },
  });
  return payments.map(payment => ({
    ...payment, approved: requests.some(request => request.paymentId === payment.id && request.approvedAt),
  }));
}

export async function approveFeeCancellation(id: string, department: string, reviewer: string) {
  const request = await prisma.feeCancellation.findUnique({ where: { paymentId_department: { paymentId: id, department } } });
  if (!request || request.completedAt) return null;
  const payment = await prisma.feePayment.findFirst({
    where: { id, status: { in: ["PENDING", "EXPIRED"] }, OR: [{ stripeSessionId: { not: null } }, { sslSessionId: { not: null } }] },
    select: { stripeSessionId: true, sslSessionId: true, provider: true },
  });
  const sessionId = payment?.provider === "SSLCOMMERZ" ? payment.sslSessionId : payment?.stripeSessionId;
  if (!payment || !sessionId) return null;
  await prisma.feeCancellation.updateMany({
    where: { paymentId: id, department, approvedAt: null, completedAt: null },
    data: { approvedAt: new Date(), approvedBy: reviewer },
  });
  const remaining = await prisma.feeCancellation.count({ where: { paymentId: id, approvedAt: null } });
  return { provider: payment.provider, sessionId, remaining };
}

export async function finishFeeCancellation(id: string, sessionId: string, provider: "STRIPE" | "SSLCOMMERZ" = "STRIPE") {
  return prisma.$transaction(async tx => {
    const approvals = await tx.feeCancellation.findMany({ where: { paymentId: id } });
    if (!approvals.length || approvals.some(request => !request.approvedAt)) return false;
    const removed = await tx.feePayment.deleteMany({
      where: { id, provider, ...(provider === "SSLCOMMERZ" ? { sslSessionId: sessionId } : { stripeSessionId: sessionId }), status: { in: ["PENDING", "EXPIRED"] }, paidAt: null },
    });
    if (removed.count) {
      await tx.feeCancellation.updateMany({ where: { paymentId: id }, data: { completedAt: new Date() } });
      return true;
    }
    return !!await tx.feeCancellation.findFirst({ where: { paymentId: id, completedAt: { not: null } } });
  });
}
