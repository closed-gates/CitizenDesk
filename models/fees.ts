import { prisma } from "@/lib/db";
import { calculateCombinedFees, type FeeInput, type FeeSelection } from "./fee-calculation";

export async function listFeeSchedules() {
  const rows = await prisma.feeSchedule.findMany({
    where: { service: { archived: false, form: { isNot: null } } },
    include: { service: { select: { name: true, category: true, form: { select: { department: true } } } } },
    orderBy: [{ service: { category: "asc" } }, { service: { name: "asc" } }],
  });
  return rows.map(({ service, ...schedule }) => ({ ...schedule, name: service.name, category: service.category, department: service.form?.department }));
}
export type FeeServiceOption = Awaited<ReturnType<typeof listFeeSchedules>>[number];

export async function createCombinedFeeEstimate(input: FeeSelection, userId: string | null, allowTestPayment = false) {
  const schedules = await listFeeSchedules();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const combined = calculateCombinedFees(schedules, input, today);
  if (!combined) return null;
  if (!userId) return { ...combined, paymentId: undefined, estimates: combined.estimates.map(estimate => ({ ...estimate, id: null as string | null })) };

  const { saved, paymentId } = await prisma.$transaction(async tx => {
    const saved = await Promise.all(combined.estimates.map(estimate => tx.feeEstimate.create({
      data: {
        userId, serviceSlug: estimate.serviceSlug,
        input: { service: estimate.serviceSlug, speed: input.speed, age: input.age, penalty: input.penalty },
        result: estimate, totalCents: estimate.total,
      },
      select: { id: true },
    })));
    const payable = allowTestPayment && combined.currency === "BDT" && combined.total >= 1000 && combined.total <= 50_000_000;
    const payment = payable ? await tx.feePayment.create({
      data: {
        userId, currency: combined.currency, totalCents: combined.total, provider: "SSLCOMMERZ",
        serviceNames: combined.estimates.map(estimate => estimate.service),
        departments: [...new Set(schedules.filter(schedule => input.services.includes(schedule.slug))
          .flatMap(schedule => schedule.department ? [schedule.department] : []))],
      },
      select: { id: true },
    }) : null;
    return { saved, paymentId: payment?.id };
  });
  return { ...combined, paymentId, estimates: combined.estimates.map((estimate, index) => ({ ...estimate, id: saved[index].id })) };
}

export async function createFeeEstimate(input: FeeInput, userId: string | null) {
  const combined = await createCombinedFeeEstimate({ ...input, services: [input.service] }, userId);
  return combined?.estimates[0] ?? null;
}

export const listOwnFeeEstimates = (userId: string) =>
  prisma.feeEstimate.findMany({
    where: { userId }, orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, serviceSlug: true, totalCents: true, createdAt: true, result: true },
  });

export async function deleteOwnFeeEstimate(id: string, userId: string) {
  const removed = await prisma.feeEstimate.deleteMany({ where: { id, userId } });
  return removed.count === 1;
}
