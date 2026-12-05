import { listFeeSchedules, listOwnFeeEstimates } from "@/models/fees";
import { canSaveProgress, catalogScope } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadFeeCalculator() {
  const profile = await requireProfile();
  const citizen = canSaveProgress(profile);
  return {
    viewer: { name: profile.name, role: profile.role },
    schedules: await listFeeSchedules(), canManage: catalogScope(profile) !== undefined, citizen,
    history: citizen ? await listOwnFeeEstimates(profile.userId) : [],
  };
}
export type FeeCalculatorData = Awaited<ReturnType<typeof loadFeeCalculator>>;
