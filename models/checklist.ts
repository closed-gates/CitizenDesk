// MODEL: the rule engine behind the personalised document checklist (Module 1, member 3).
// Import-free so `npm test` can run it directly.

// showWhen: asked only when earlier answers match (e.g. re-issue reason only for a re-issue).
export type Question = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  showWhen?: Condition;
};
export type Answers = Record<string, string>;
// A requirement applies when, for every key it lists, the citizen's answer is one of the values.
export type Condition = Record<string, string[]>;
export type Requirement = { name: string; detail: string | null; when: Condition };

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

// Every question that is asked must be answered with one of its own options; anything else in the
// form, including answers to questions that are not asked, is ignored. Questions come in order, so a
// showWhen only looks at answers already given.
export function parseAnswers(questions: Question[], raw: Record<string, unknown>): Result<Answers> {
  const answers: Answers = {};
  for (const question of questions) {
    if (question.showWhen && !appliesTo(question.showWhen, answers)) continue;
    const value = raw[question.key];
    if (typeof value !== "string" || !question.options.some((option) => option.value === value))
      return { ok: false, error: `Answer “${question.label}”.` };
    answers[question.key] = value;
  }
  return { ok: true, data: answers };
}

export const appliesTo = (when: Condition, answers: Answers) =>
  Object.entries(when).every(([key, allowed]) => allowed.includes(answers[key]));

export const buildChecklist = <T extends Requirement>(requirements: T[], answers: Answers) =>
  requirements.filter((requirement) => appliesTo(requirement.when, answers));

// "Renewal, and 18 to 64 or 65 or older" — the rule in the words citizens see in the questionnaire.
export function describeCondition(questions: Question[], when: Condition) {
  const parts = Object.entries(when).map(([key, allowed]) => {
    const question = questions.find((q) => q.key === key);
    return allowed.map((value) => question?.options.find((o) => o.value === value)?.label ?? value).join(" or ");
  });
  return parts.length ? parts.join(", and ") : "Always";
}
