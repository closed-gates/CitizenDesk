import { prisma } from "@/lib/db";
import { calculateFee, type FeeInput } from "./fee-calculation";

export const listFeeSchedules = () => prisma.feeSchedule.findMany({ orderBy: { name: "asc" } });

export async function createFeeEstimate(input: FeeInput, userId: string | null) {
  const schedule = await prisma.feeSchedule.findUnique({ where: { slug: input.service } });
  if (!schedule) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const estimate = calculateFee(schedule, input, today);
  if (!userId) return { ...estimate, id: null };
  const saved = await prisma.feeEstimate.create({
    data: { userId, serviceSlug: schedule.slug, input, result: estimate, totalCents: estimate.total },
    select: { id: true },
  });
  return { ...estimate, id: saved.id };
}
