import { notFound } from "next/navigation";
import { listFaqEntries, listPublishedFaqEntries, listMyCitizenQuestions, listCitizenQuestionsForAdmin } from "@/models/faq";
import { canFileComplaint, isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadFaqPage() {
  const profile = await requireProfile();
  return {
    viewer: { name: profile.name, role: profile.role },
    entries: await listPublishedFaqEntries(),
    myQuestions: canFileComplaint(profile) ? await listMyCitizenQuestions(profile.userId) : [],
    canAsk: canFileComplaint(profile),
    canManage: isActiveAdmin(profile),
  };
}

export async function loadFaqManagePage() {
  const profile = await requireProfile();
  if (!isActiveAdmin(profile)) notFound();
  const [entries, questions] = await Promise.all([listFaqEntries(), listCitizenQuestionsForAdmin()]);
  return { viewer: { name: profile.name, role: profile.role }, entries, questions };
}
