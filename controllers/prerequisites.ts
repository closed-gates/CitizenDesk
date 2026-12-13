import { notFound } from "next/navigation";
import { catalogScope } from "@/models/roles";
import { analyzePrerequisites, type PrerequisiteAnswer } from "@/models/prerequisite-rules";
import { listPrerequisiteTargets, loadPrerequisiteManagement, loadPublishedPrerequisitePlan } from "@/models/prerequisites";
import { requireProfile } from "./session";

export async function requirePrerequisiteManager() {
  const profile = await requireProfile();
  const scope = catalogScope(profile);
  if (scope === undefined) notFound();
  return { profile, scope };
}

export async function loadPrerequisiteIndex(slug?: string) {
  const profile = await requireProfile();
  return {
    viewer: { name: profile.name, role: profile.role },
    canManage: catalogScope(profile) !== undefined,
    targets: await listPrerequisiteTargets(),
    selected: slug ? await loadPublishedPrerequisitePlan(slug) : null,
    slug,
  };
}

export async function loadPrerequisiteEditor(slug?: string) {
  const { profile, scope } = await requirePrerequisiteManager();
  const data = await loadPrerequisiteManagement(scope, slug);
  if (slug && !data.targets.some(service => service.slug === slug)) notFound();
  return { ...data, slug, viewer: { name: profile.name, role: profile.role } };
}

export function makePrerequisiteResult(questions: NonNullable<Awaited<ReturnType<typeof loadPublishedPrerequisitePlan>>>["questions"],
  answers: Record<string, PrerequisiteAnswer> = {}) {
  return analyzePrerequisites(questions, answers);
}

export type PrerequisiteIndexData = Awaited<ReturnType<typeof loadPrerequisiteIndex>>;
export type PrerequisiteEditorData = Awaited<ReturnType<typeof loadPrerequisiteEditor>>;
export type PrerequisiteResult = ReturnType<typeof makePrerequisiteResult>;
