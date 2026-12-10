// CONTROLLER: page loaders for the FAQ and Help Center (public search + admin management).
import { notFound } from "next/navigation";
import { getFaqByIdAdmin, listAllFaqsAdmin, listPublishedFaqs } from "@/models/faq";
import { FAQ_TOPICS } from "@/models/faq-rules";
import { listServicesForContentSelect } from "@/models/form-guide";
import { canManageHelpContent } from "@/models/roles";
import { getOptionalSessionProfile, requireProfile } from "./session";

export async function loadHelpCenterPage(searchParams: Promise<{ q?: string; topic?: string; service?: string }>) {
  const [session, params, services] = await Promise.all([
    getOptionalSessionProfile(),
    searchParams,
    listServicesForContentSelect(),
  ]);

  const q = params.q?.trim() ?? "";
  const topic = params.topic?.trim() ?? "";
  const serviceSlug = params.service?.trim() ?? "";

  const faqs = await listPublishedFaqs({ q, topic, serviceSlug });

  return {
    viewer: session?.profile ? { name: session.profile.name, role: session.profile.role } : null,
    canManage: session?.profile ? canManageHelpContent(session.profile) : false,
    q,
    topic,
    serviceSlug,
    topics: FAQ_TOPICS,
    services: services.filter((s) => !s.archived),
    faqs,
  };
}

export async function loadHelpManagePage(searchParams: Promise<{ edit?: string; add?: string; saved?: string }>) {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) notFound();

  const { edit, add, saved } = await searchParams;
  const [faqs, editingFaq, services] = await Promise.all([
    listAllFaqsAdmin(),
    edit ? getFaqByIdAdmin(edit) : Promise.resolve(null),
    listServicesForContentSelect(),
  ]);

  if (edit && !editingFaq) notFound();

  return {
    viewer: { name: profile.name, role: profile.role },
    editing: Boolean(edit) || add === "1",
    editingFaq,
    saved: saved ?? null,
    faqs,
    topics: FAQ_TOPICS,
    services,
  };
}

export type HelpCenterData = Awaited<ReturnType<typeof loadHelpCenterPage>>;
export type HelpManageData = Awaited<ReturnType<typeof loadHelpManagePage>>;
