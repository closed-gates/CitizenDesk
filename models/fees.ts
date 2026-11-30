import { prisma } from "@/lib/db";
import { listServices } from "./service";
import { calculateFee, type FeeInput } from "./fee-calculation";

export async function listFeeSchedules() {
  const [schedules, services] = await Promise.all([
    prisma.feeSchedule.findMany({ orderBy: { name: "asc" } }),
    listServices(),
  ]);
  const directory = new Map(services.map(service => [service.slug, service]));
  return schedules.map(schedule => {
    const service = directory.get(schedule.slug);
    return { ...schedule, name: service?.name ?? schedule.name, category: service?.category ?? "other" };
  }).sort((first, second) => first.category.localeCompare(second.category) || first.name.localeCompare(second.name));
}
export type FeeServiceOption = Awaited<ReturnType<typeof listFeeSchedules>>[number];

export async function createFeeEstimate(input: FeeInput, userId: string | null) {
  const schedule = await prisma.feeSchedule.findUnique({ where: { slug: input.service } });
  if (!schedule) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const service = await prisma.service.findUnique({ where: { slug: input.service }, select: { name: true } });
  const estimate = calculateFee({ ...schedule, name: service?.name ?? schedule.name }, input, today);
  if (!userId) return { ...estimate, id: null };
  const saved = await prisma.feeEstimate.create({
    data: { userId, serviceSlug: schedule.slug, input, result: estimate, totalCents: estimate.total },
    select: { id: true },
  });
  return { ...estimate, id: saved.id };
}
