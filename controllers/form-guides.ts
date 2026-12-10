// CONTROLLER: page loaders for Form Guides (public browse + admin management).
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/models/directory";
import {
  getFormGuideByIdAdmin,
  getPublishedFormGuideBySlug,
  listAllFormGuidesAdmin,
  listPublishedFormGuides,
  listServicesForContentSelect,
} from "@/models/form-guide";
import { canManageHelpContent } from "@/models/roles";
import { getOptionalSessionProfile, requireProfile } from "./session";

export async function loadFormGuideIndex(searchParams: Promise<{ q?: string; category?: string }>) {
  const [session, params] = await Promise.all([getOptionalSessionProfile(), searchParams]);
  const q = params.q?.trim() ?? "";
  const category = params.category?.trim() ?? "";
  const guides = await listPublishedFormGuides({ q, category });

  return {
    viewer: session?.profile ? { name: session.profile.name, role: session.profile.role } : null,
    canManage: session?.profile ? canManageHelpContent(session.profile) : false,
    q,
    category,
    categories: CATEGORIES.map((c) => ({ slug: c, label: c.charAt(0).toUpperCase() + c.slice(1) })),
    guides,
  };
}

export async function loadFormGuideDetail(slug: string) {
  const [session, guide] = await Promise.all([getOptionalSessionProfile(), getPublishedFormGuideBySlug(slug)]);
  if (!guide) notFound();

  return {
    viewer: session?.profile ? { name: session.profile.name, role: session.profile.role } : null,
    canManage: session?.profile ? canManageHelpContent(session.profile) : false,
    guide,
  };
}

export async function loadFormGuideManage(searchParams: Promise<{ edit?: string; add?: string; saved?: string }>) {
  const profile = await requireProfile();
  if (!canManageHelpContent(profile)) notFound();

  const { edit, add, saved } = await searchParams;
  const [guides, editingGuide, services] = await Promise.all([
    listAllFormGuidesAdmin(),
    edit ? getFormGuideByIdAdmin(edit) : Promise.resolve(null),
    listServicesForContentSelect(),
  ]);

  if (edit && !editingGuide) notFound();

  return {
    viewer: { name: profile.name, role: profile.role },
    editing: Boolean(edit) || add === "1",
    editingGuide,
    saved: saved ?? null,
    guides,
    services,
  };
}

export type FormGuideIndexData = Awaited<ReturnType<typeof loadFormGuideIndex>>;
export type FormGuideDetailData = Awaited<ReturnType<typeof loadFormGuideDetail>>;
export type FormGuideManageData = Awaited<ReturnType<typeof loadFormGuideManage>>;
