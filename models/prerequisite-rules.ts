import { z } from "zod";

const keySchema = z.string().regex(/^q[1-6]$/);
const questionSchema = z.object({
  key: keySchema,
  prompt: z.string().trim().min(1).max(220),
  serviceSlug: z.string().min(1).max(160),
  requires: z.array(keySchema).max(5),
  when: keySchema.nullable(),
});

export type PrerequisiteQuestion = z.infer<typeof questionSchema>;
export type PrerequisiteAnswer = "current" | "missing" | "outdated" | "unsure";

function orderedQuestions(questions: PrerequisiteQuestion[], includeConditions: boolean) {
  const byKey = new Map(questions.map(question => [question.key, question]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: PrerequisiteQuestion[] = [];

  function visit(key: string): boolean {
    if (visited.has(key)) return true;
    const question = byKey.get(key);
    if (!question || visiting.has(key)) return false;
    visiting.add(key);
    const dependencies = includeConditions && question.when
      ? [...question.requires, question.when] : question.requires;
    if (!dependencies.every(visit)) return false;
    visiting.delete(key);
    visited.add(key);
    ordered.push(question);
    return true;
  }

  return questions.every(question => visit(question.key)) ? ordered : null;
}

export const prerequisiteQuestionnaire = z.array(questionSchema).min(4).max(6).superRefine((questions, context) => {
  if (new Set(questions.map(question => question.key)).size !== questions.length ||
      new Set(questions.map(question => question.serviceSlug)).size !== questions.length) {
    context.addIssue({ code: "custom", message: "Use a different prerequisite service for each question." });
  }
  if (questions.filter(question => !question.when).length < 4) {
    context.addIssue({ code: "custom", message: "Set at least four questions to Always. Any remaining questions can be follow-ups." });
  }
  if (!orderedQuestions(questions, true)) {
    context.addIssue({ code: "custom", message: "Dependencies and follow-ups must point to configured questions and cannot form a loop." });
  }
});

export function parsePrerequisiteAnswer(value: unknown): PrerequisiteAnswer | undefined {
  if (value === "current" || value === "missing" || value === "outdated" || value === "unsure") return value;
}

export function analyzePrerequisites(questions: PrerequisiteQuestion[], submitted: Record<string, PrerequisiteAnswer>) {
  // Prerequisites and branch conditions need answers before their dependent questions.
  const questionOrder = orderedQuestions(questions, true);
  const resolutionOrder = orderedQuestions(questions, false);
  if (!questionOrder || !resolutionOrder) return null;

  const answers: Record<string, PrerequisiteAnswer> = {};
  const answered: PrerequisiteQuestion[] = [];
  for (const question of questionOrder) {
    const trigger = question.when ? answers[question.when] : undefined;
    if (question.when && trigger !== "missing" && trigger !== "outdated") continue;
    const answer = submitted[question.key];
    if (!answer) return { answers, answered, next: question, steps: [] };
    answers[question.key] = answer;
    answered.push(question);
  }

  const steps = resolutionOrder.flatMap(question => {
    const answer = answers[question.key];
    return answer && answer !== "current" ? [{ question, answer }] : [];
  });
  return { answers, answered, next: null, steps };
}
