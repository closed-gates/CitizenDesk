import { prisma } from "@/lib/db";
import type { FeeScheduleInput } from "./fee-schedule-rules";

export type FeeScope = string | null | undefined;
function serviceScope(scope: string | null) {
  return {
    archived: false,
    form: scope === null ? { isNot: null } : { is: { department: scope } },
  };
}

export async function listManagedFeeServices(scope: FeeScope) {
  if (scope === undefined) return [];
  return prisma.service.findMany({
    where: serviceScope(scope),
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: {
      slug: true, name: true, category: true,
      form: { select: { department: true } }, feeSchedule: true,
    },
  });
}

export async function getManagedFeeSchedule(slug: string, scope: FeeScope) {
  if (scope === undefined) return null;
  return prisma.feeSchedule.findFirst({
    where: { slug, service: serviceScope(scope) },
    include: { service: { select: { name: true, form: { select: { department: true } } } } },
  });
}

export async function saveManagedFeeSchedule(input: FeeScheduleInput, creating: boolean, scope: FeeScope) {
  if (scope === undefined) return false;
  const { slug, ...settings } = input;
  const service = await prisma.service.findFirst({
    where: { slug, ...serviceScope(scope) }, select: { name: true },
  });
  if (!service) return false;
  // Parent and nested fee mutation are scoped together, as in service/form management.
  await prisma.service.update({
    where: { slug, ...serviceScope(scope) },
    data: {
      feeSchedule: creating
        ? { create: { ...settings, name: service.name } }
        : { update: { ...settings, name: service.name } },
    },
  });
  return true;
}

export async function deleteManagedFeeSchedule(slug: string, scope: FeeScope) {
  if (scope === undefined) return false;
  const removed = await prisma.feeSchedule.deleteMany({
    where: { slug, service: serviceScope(scope) },
  });
  return removed.count === 1;
}
