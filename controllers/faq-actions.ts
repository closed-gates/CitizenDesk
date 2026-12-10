"use server";

import { revalidatePath } from "next/cache";
import { answerCitizenQuestion, createCitizenQuestion, deleteFaqEntry, saveFaqEntry, validateCitizenQuestion, validateFaq } from "@/models/faq";
import { canFileComplaint, isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";

export type FaqFormState = { error?: string; savedAt?: string } | null;

export async function askCitizenQuestion(_prev: FaqFormState, formData: FormData): Promise<FaqFormState> {
  const profile = await requireProfile();
  if (!canFileComplaint(profile)) return { error: "Only active citizen accounts can ask a question." };
  const checked = validateCitizenQuestion(String(formData.get("question") ?? ""));
  if (!checked.ok) return { error: checked.error };
  await createCitizenQuestion(profile.userId, checked.question);
  revalidatePath("/faq");
  revalidatePath("/faq/manage");
  return { savedAt: new Date().toISOString() };
}

export async function saveFaqAction(_prev: FaqFormState, formData: FormData): Promise<FaqFormState> {
  const profile = await requireProfile();
  if (!isActiveAdmin(profile)) return { error: "Only admins can manage FAQ entries." };
  const checked = validateFaq({
    question: String(formData.get("question") ?? ""),
    answer: String(formData.get("answer") ?? ""),
    status: String(formData.get("status") ?? "DRAFT") as "DRAFT" | "PUBLISHED",
  });
  if (!checked.ok) return { error: checked.error };
  await saveFaqEntry(String(formData.get("id") ?? "") || undefined, checked.data);
  revalidatePath("/faq");
  revalidatePath("/faq/manage");
  return { savedAt: new Date().toISOString() };
}

export async function deleteFaqAction(formData: FormData) {
  const profile = await requireProfile();
  if (!isActiveAdmin(profile)) return;
  await deleteFaqEntry(String(formData.get("id") ?? ""));
  revalidatePath("/faq");
  revalidatePath("/faq/manage");
}

export async function answerCitizenQuestionAction(_prev: FaqFormState, formData: FormData): Promise<FaqFormState> {
  const profile = await requireProfile();
  if (!isActiveAdmin(profile)) return { error: "Only admins can answer citizen questions." };
  const answer = String(formData.get("answer") ?? "").trim();
  if (!answer || answer.length > 5000) return { error: "Enter an answer up to 5,000 characters." };
  await answerCitizenQuestion(String(formData.get("id") ?? ""), answer, profile.userId);
  revalidatePath("/faq");
  revalidatePath("/faq/manage");
  return { savedAt: new Date().toISOString() };
}
