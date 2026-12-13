"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parsePrerequisiteAnswer, prerequisiteQuestionnaire, type PrerequisiteAnswer } from "@/models/prerequisite-rules";
import { deletePrerequisitePlan, loadPublishedPrerequisitePlan, savePrerequisitePlan } from "@/models/prerequisites";
import { makePrerequisiteResult, requirePrerequisiteManager, type PrerequisiteResult } from "./prerequisites";
import { requireProfile } from "./session";

export async function answerPrerequisite(_previous: PrerequisiteResult, data: FormData): Promise<PrerequisiteResult> {
  await requireProfile();
  const slug = String(data.get("slug") ?? "");
  const plan = await loadPublishedPrerequisitePlan(slug);
  if (!plan) return null;
  const answers: Record<string, PrerequisiteAnswer> = {};
  const edit = data.get("edit");
  for (const question of plan.questions) {
    if (edit === question.key) continue;
    const answer = parsePrerequisiteAnswer(data.get(question.key));
    if (answer) answers[question.key] = answer;
  }
  return makePrerequisiteResult(plan.questions, answers);
}

export async function changePrerequisitePlan(_previous: string, data: FormData): Promise<string> {
  const { scope } = await requirePrerequisiteManager();
  const slug = String(data.get("slug") ?? "");
  try {
    if (data.get("intent") === "delete") {
      if (!(await deletePrerequisitePlan(slug, scope)).count) return "This plan is unavailable.";
    } else {
      const questions = Array.from({ length: 6 }, (_, index) => {
        const key = "q" + (index + 1);
        return {
          key, prompt: String(data.get(key + "Prompt") ?? "").trim(),
          serviceSlug: String(data.get(key + "Service") ?? ""),
          requires: data.getAll(key + "Requires").filter(Boolean),
          when: data.get(key + "When") || null,
        };
      }).filter(question => question.prompt || question.serviceSlug || question.requires.length || question.when);
      const parsed = prerequisiteQuestionnaire.safeParse(questions);
      if (!parsed.success) return parsed.error.issues[0].message;
      if (!await savePrerequisitePlan(slug, parsed.data, scope)) {
        return "Choose published prerequisite services other than the target service.";
      }
    }
  } catch {
    return "The plan could not be changed. Verify that the service is still in your department.";
  }
  revalidatePath("/prerequisites");
  revalidatePath("/prerequisites/manage");
  redirect("/prerequisites/manage");
}
