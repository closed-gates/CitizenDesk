import { prisma } from "@/lib/db";
import { randomUUID } from "node:crypto";
import type { CitizenQuestion, FaqEntry } from "@/lib/generated/prisma/client";

export type { CitizenQuestion, FaqEntry };

export type FaqInput = { question: string; answer: string; status: "DRAFT" | "PUBLISHED" };
export function validateFaq(input: FaqInput) {
  const question = input.question.trim();
  const answer = input.answer.trim();
  if (!question || question.length > 240) return { ok: false as const, error: "Enter a question up to 240 characters." };
  if (!answer || answer.length > 5000) return { ok: false as const, error: "Enter an answer up to 5,000 characters." };
  if (input.status !== "DRAFT" && input.status !== "PUBLISHED") return { ok: false as const, error: "Choose whether this FAQ is a draft or published." };
  return { ok: true as const, data: { question, answer, status: input.status } };
}

export function validateCitizenQuestion(value: string) {
  const question = value.trim();
  if (question.length < 5 || question.length > 3000) {
    return { ok: false as const, error: "Write a question between 5 and 3,000 characters." };
  }
  return { ok: true as const, question };
}

export const listFaqEntries = () => prisma.faqEntry.findMany({ orderBy: [{ createdAt: "desc" }] });
export const listPublishedFaqEntries = () => prisma.faqEntry.findMany({
  where: { status: "PUBLISHED" },
  orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
});
export const saveFaqEntry = (id: string | undefined, data: FaqInput) =>
  id
    ? prisma.faqEntry.update({ where: { id }, data })
    : prisma.faqEntry.create({
        data: {
          ...data,
          slug: `${data.question.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72) || "faq"}-${randomUUID().slice(0, 8)}`,
        },
      });
export const deleteFaqEntry = (id: string) => prisma.faqEntry.deleteMany({ where: { id } });
export const createCitizenQuestion = (userId: string, question: string) =>
  prisma.citizenQuestion.create({ data: { userId, question } });
export const listMyCitizenQuestions = (userId: string) =>
  prisma.citizenQuestion.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
export const answerCitizenQuestion = (id: string, answer: string, adminId: string) =>
  prisma.citizenQuestion.update({
    where: { id },
    data: { answer, answeredBy: adminId, answeredAt: new Date() },
  });

export async function listCitizenQuestionsForAdmin() {
  const questions = await prisma.citizenQuestion.findMany({ orderBy: [{ answeredAt: "asc" }, { createdAt: "desc" }] });
  const profiles = await prisma.profile.findMany({
    where: { userId: { in: questions.map((question) => question.userId) } },
    select: { userId: true, name: true, email: true },
  });
  const byId = new Map(profiles.map((profile) => [profile.userId, profile]));
  return questions.map((question) => ({
    ...question,
    citizenName: byId.get(question.userId)?.name ?? "Citizen",
    citizenEmail: byId.get(question.userId)?.email ?? "",
  }));
}

export type AdminCitizenQuestion = Awaited<ReturnType<typeof listCitizenQuestionsForAdmin>>[number];
