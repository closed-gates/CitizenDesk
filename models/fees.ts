import { prisma } from "@/lib/db";
import { listServices } from "./service";
import { calculateCombinedFees, type FeeInput, type FeeSelection } from "./fee-calculation";

export async function listFeeSchedules() {
  const [schedules, services] = await Promise.all([
    prisma.feeSchedule.findMany({ orderBy: { name: "asc" } }),
    listServices(),
  ]);
  const directory = new Map(services.map(service => [service.slug, service]));
  return schedules.filter(schedule => directory.has(schedule.slug)).map(schedule => {
    const service = directory.get(schedule.slug);
    return { ...schedule, name: service?.name ?? schedule.name, category: service?.category ?? "other" };
  }).sort((first, second) => first.category.localeCompare(second.category) || first.name.localeCompare(second.name));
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

// Preserve the existing single-service API response.
export async function createFeeEstimate(input: FeeInput, userId: string | null) {
  const combined = await createCombinedFeeEstimate({ ...input, services: [input.service] }, userId);
  return combined?.estimates[0] ?? null;
}
