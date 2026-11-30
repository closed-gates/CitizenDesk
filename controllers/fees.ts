import { listFeeSchedules } from "@/models/fees";
import { requireProfile } from "./session";

export async function loadFeeCalculator() {
  const profile = await requireProfile();
  const schedules = await listFeeSchedules();
  return { viewer: { name: profile.name, role: profile.role }, schedules };
}
export type FeeCalculatorData = Awaited<ReturnType<typeof loadFeeCalculator>>;
