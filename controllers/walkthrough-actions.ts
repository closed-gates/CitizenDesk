"use server";
// CONTROLLER: save or clear walkthrough checkbox progress. Every export is a public endpoint.

import { revalidatePath } from "next/cache";
import { canSaveProgress } from "@/models/roles";
import { findServiceBySlug } from "@/models/service";
import {
  canToggleWalkthroughStep,
  progressPercent,
  remainingLabel,
  toggleCompletedKey,
} from "@/models/walkthrough";
import { clearProgress, getCompletedKeys, saveCompletedKeys } from "@/models/walkthrough-progress";
import { getWalkthroughRecord } from "@/models/walkthrough-record";
import { requireProfile } from "./session";

export type WalkthroughProgressState = {
  error?: string;
  completedStepKeys?: string[];
  percent?: number;
  remaining?: string;
  message?: string;
} | null;

export async function toggleWalkthroughStep(
  _prev: WalkthroughProgressState,
  formData: FormData,
): Promise<WalkthroughProgressState> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) {
    return { error: "Only citizen accounts can save walkthrough progress." };
  }

  const slug = String(formData.get("service") ?? "");
  const stepKey = String(formData.get("step") ?? "");
  const [service, guide] = [await findServiceBySlug(slug), await getWalkthroughRecord(slug)];
  if (!service || !guide) return { error: "This walkthrough is no longer listed." };

  const current = await getCompletedKeys(profile.userId, service.id, guide.steps);
  if (!guide.steps.some((step) => step.key === stepKey)) {
    return { error: "That step is not part of this walkthrough.", completedStepKeys: current };
  }
  if (!canToggleWalkthroughStep(current, stepKey, guide.steps)) {
    return {
      error: current.includes(stepKey)
        ? "Undo later steps first, or only uncheck the latest completed step."
        : "Complete the earlier steps before marking this one as done.",
      completedStepKeys: current,
    };
  }
  const next = toggleCompletedKey(current, stepKey, guide.steps);

  await saveCompletedKeys(profile.userId, service.id, next);
  revalidatePath(`/walkthrough/${slug}`);
  revalidatePath("/dashboard");
  revalidatePath("/walkthrough");
  return {
    completedStepKeys: next,
    percent: progressPercent(next.length, guide.steps.length),
    remaining: remainingLabel(guide, next.length),
    message: "Progress saved",
  };
}

export async function resetWalkthroughProgress(
  _prev: WalkthroughProgressState,
  formData: FormData,
): Promise<WalkthroughProgressState> {
  const profile = await requireProfile();
  if (!canSaveProgress(profile)) {
    return { error: "Only citizen accounts can reset walkthrough progress." };
  }

  const slug = String(formData.get("service") ?? "");
  const [service, guide] = [await findServiceBySlug(slug), await getWalkthroughRecord(slug)];
  if (!service || !guide) return { error: "This walkthrough is no longer listed." };

  await clearProgress(profile.userId, service.id);
  revalidatePath(`/walkthrough/${slug}`);
  revalidatePath("/dashboard");
  revalidatePath("/walkthrough");
  return {
    completedStepKeys: [],
    percent: 0,
    remaining: remainingLabel(guide, 0),
    message: "Progress reset",
  };
}
