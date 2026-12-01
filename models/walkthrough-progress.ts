// MODEL: persisted walkthrough checkbox progress for citizens.
import { prisma } from "@/lib/db";
import type { WalkthroughStep } from "./walkthrough-definitions";
import { parseCompletedKeys } from "./walkthrough";

export async function getCompletedKeys(userId: string, serviceId: string, steps: WalkthroughStep[]) {
  const row = await prisma.walkthroughProgress.findUnique({
    where: { userId_serviceId: { userId, serviceId } },
  });
  return parseCompletedKeys(row?.completedStepKeys, steps);
}

export const saveCompletedKeys = (userId: string, serviceId: string, completedStepKeys: string[]) =>
  prisma.walkthroughProgress.upsert({
    where: { userId_serviceId: { userId, serviceId } },
    update: { completedStepKeys },
    create: { userId, serviceId, completedStepKeys },
  });

export const clearProgress = (userId: string, serviceId: string) =>
  prisma.walkthroughProgress.deleteMany({ where: { userId, serviceId } });

export const listSavedWalkthroughs = (userId: string) =>
  prisma.walkthroughProgress.findMany({
    where: { userId, service: { archived: false } },
    orderBy: { updatedAt: "desc" },
    select: {
      updatedAt: true,
      completedStepKeys: true,
      service: { select: { slug: true, name: true } },
    },
  });
