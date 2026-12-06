import { listOwnFeePayments } from "@/models/fee-payments";
import { listFeeSchedules } from "@/models/fees";
import { canPayGovernmentFees, catalogScope } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadFeeCalculator() {
  const profile = await requireProfile();
  return {
    viewer: { name: profile.name, role: profile.role },
    schedules: await listFeeSchedules(), canManage: catalogScope(profile) !== undefined,
    payments: canPayGovernmentFees(profile) ? await listOwnFeePayments(profile.userId) : [],
  };
}
export type FeeCalculatorData = Awaited<ReturnType<typeof loadFeeCalculator>>;
