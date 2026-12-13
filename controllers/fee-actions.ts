"use server";
import { revalidatePath } from "next/cache";
import { sslcommerzSettings } from "@/lib/sslcommerz";

import { parseFeeSelection } from "@/models/fee-calculation";
import { createCombinedFeeEstimate, deleteOwnFeeEstimate } from "@/models/fees";
import { canPayGovernmentFees, canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

export type FeeState = {
  error?: string;
  estimate?: NonNullable<Awaited<ReturnType<typeof createCombinedFeeEstimate>>>;
} | null;

export async function calculateFeeAction(_previous: FeeState, form: FormData): Promise<FeeState> {
  const profile = await requireProfile();
  const age = form.get("age");
  const penalty = form.get("penalty");
  const input = parseFeeSelection({
    services: form.getAll("services"), speed: form.get("speed"),
    age: typeof age === "string" && age.trim() ? Number(age) : null,
    penalty: typeof penalty === "string" && penalty.trim() ? Number(penalty) : null,
  });
  if (!input) return { error: "Select at least one service and a speed, enter an age from 0 to 120, and select a penalty period." };
  try {
    const estimate = await createCombinedFeeEstimate(
      input, canSaveProgress(profile) ? profile.userId : null,
      canPayGovernmentFees(profile) && !!sslcommerzSettings(),
    );
    revalidatePath("/fees");
    return estimate ? { estimate } : { error: "Select services with available fee schedules in the same currency." };
  } catch {
    return { error: "The estimates could not be saved. Please try again." };
  }
}
export async function removeSavedFeeEstimate(data: FormData) {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) return;
  await deleteOwnFeeEstimate(String(data.get("id") ?? ""), profile.userId);
  revalidatePath("/fees");
}
