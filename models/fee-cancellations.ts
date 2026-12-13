import { prisma } from "@/lib/db";

export async function requestFeeCancellation(id: string, userId: string, reason: string) {
  return prisma.$transaction(async tx => {
    const where = { id, userId, status: "PENDING" as const, stripeSessionId: { not: null } };
    // Lock the pending payment while the department assignments are recorded.
    const locked = await tx.feePayment.updateMany({ where, data: { status: "PENDING" } });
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
      data: [...new Set(departments)].map(department => ({ paymentId: id, department: department!, reason })),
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
  const requestsByPayment = new Map(requests.map(request => [request.paymentId, request]));
  return payments.map(payment => {
    const request = requestsByPayment.get(payment.id);
    return { ...payment, approved: !!request?.approvedAt, reason: request?.reason ?? null };
  });
}

export async function approveFeeCancellation(id: string, department: string, reviewer: string) {
  const request = await prisma.feeCancellation.findUnique({ where: { paymentId_department: { paymentId: id, department } } });
  if (!request || request.completedAt) return null;
  const payment = await prisma.feePayment.findFirst({
    where: { id, status: { in: ["PENDING", "EXPIRED"] }, stripeSessionId: { not: null } },
    select: { stripeSessionId: true },
  });
  if (!payment?.stripeSessionId) return null;
  await prisma.feeCancellation.updateMany({
    where: { paymentId: id, department, approvedAt: null, completedAt: null },
    data: { approvedAt: new Date(), approvedBy: reviewer },
  });
  const remaining = await prisma.feeCancellation.count({ where: { paymentId: id, approvedAt: null } });
  return { sessionId: payment.stripeSessionId, remaining };
}

export async function finishFeeCancellation(id: string, sessionId: string) {
  return prisma.$transaction(async tx => {
    const approvals = await tx.feeCancellation.findMany({ where: { paymentId: id } });
    if (!approvals.length || approvals.some(request => !request.approvedAt)) return false;
    const removed = await tx.feePayment.deleteMany({
      where: { id, stripeSessionId: sessionId, status: { in: ["PENDING", "EXPIRED"] }, paidAt: null },
    });
    if (removed.count) {
      await tx.feeCancellation.updateMany({ where: { paymentId: id }, data: { completedAt: new Date() } });
      return true;
    }
    return !!await tx.feeCancellation.findFirst({ where: { paymentId: id, completedAt: { not: null } } });
  });
}
