"use server";

import { parseFeeInput } from "@/models/fee-calculation";
import { createFeeEstimate } from "@/models/fees";
import { canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

export type FeeState = {
  error?: string;
  estimate?: NonNullable<Awaited<ReturnType<typeof createFeeEstimate>>>;
} | null;

export async function calculateFeeAction(_previous: FeeState, form: FormData): Promise<FeeState> {
  const profile = await requireProfile();
  const age = form.get("age");
  const penalty = form.get("penalty");
  const input = parseFeeInput({
    service: form.get("service"), speed: form.get("speed"),
    age: typeof age === "string" && age.trim() ? Number(age) : null,
    penalty: typeof penalty === "string" && penalty.trim() ? Number(penalty) : null,
  });
  if (!input) return { error: "Choose a service and speed, enter an age from 0 to 120, and select a penalty period." };
  try {
    const estimate = await createFeeEstimate(input, canSaveProgress(profile) ? profile.userId : null);
    return estimate ? { estimate } : { error: "This service has no fee schedule. Choose another service." };
  } catch {
    return { error: "The estimate could not be saved. Please try again." };
  }
}
