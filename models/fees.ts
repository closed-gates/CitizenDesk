import { prisma } from "@/lib/db";
import { calculateCombinedFees, type FeeInput, type FeeSelection } from "./fee-calculation";

export async function listFeeSchedules() {
  const rows = await prisma.feeSchedule.findMany({
    where: { service: { archived: false, form: { isNot: null } } },
    include: { service: { select: { name: true, category: true } } },
    orderBy: [{ service: { category: "asc" } }, { service: { name: "asc" } }],
  });
  return rows.map(({ service, ...schedule }) => ({ ...schedule, name: service.name, category: service.category }));
}
export type FeeServiceOption = Awaited<ReturnType<typeof listFeeSchedules>>[number];

export async function createCombinedFeeEstimate(input: FeeSelection, userId: string | null) {
  const schedules = await listFeeSchedules();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const combined = calculateCombinedFees(schedules, input, today);
  if (!combined) return null;
  if (!userId) return { ...combined, estimates: combined.estimates.map(estimate => ({ ...estimate, id: null as string | null })) };

  const saved = await prisma.$transaction(combined.estimates.map(estimate =>
    prisma.feeEstimate.create({
      data: {
        userId, serviceSlug: estimate.serviceSlug,
        input: { service: estimate.serviceSlug, speed: input.speed, age: input.age, penalty: input.penalty },
        result: estimate, totalCents: estimate.total,
      },
      select: { id: true },
    })));
  return { ...combined, estimates: combined.estimates.map((estimate, index) => ({ ...estimate, id: saved[index].id })) };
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
