// CONTROLLER: page loaders for step-by-step walkthroughs (Module 1, member 2).
// Citizens save checkbox progress; staff can open the same guide to preview it.
import { notFound } from "next/navigation";
import { canSaveProgress } from "@/models/roles";
import { findServiceBySlug, listServices } from "@/models/service";
import { findWalkthrough, listWalkthroughSlugs } from "@/models/walkthrough-definitions";
import { currentStepKey, modeCounts, progressPercent, remainingLabel } from "@/models/walkthrough";
import { getCompletedKeys } from "@/models/walkthrough-progress";
import { requireProfile } from "./session";

export async function loadWalkthroughList() {
  const profile = await requireProfile();
  const services = await listServices();
  const withGuides = new Set(listWalkthroughSlugs());
  return {
    viewer: { name: profile.name, role: profile.role },
    services: services
      .filter((service) => withGuides.has(service.slug))
      .map((service) => {
        const guide = findWalkthrough(service.slug)!;
        const counts = modeCounts(guide.steps);
        return {
          slug: service.slug,
          name: service.name,
          category: service.category,
          summary: service.summary,
          stepCount: counts.total,
          totalFeeLabel: guide.totalFeeLabel,
        };
      }),
  };
}

export async function loadWalkthrough(slug: string) {
  const profile = await requireProfile();
  const [service, guide] = [await findServiceBySlug(slug), findWalkthrough(slug)];
  if (!service || !guide) notFound();

  const canSave = canSaveProgress(profile);
  const completedStepKeys = canSave ? await getCompletedKeys(profile.userId, service.id, guide.steps) : [];
  const counts = modeCounts(guide.steps);

  return {
    viewer: { name: profile.name, role: profile.role },
    canSave,
    service: {
      slug: service.slug,
      name: service.name,
      category: service.category,
      verifiedAt: service.verifiedAt,
      sourceUrl: service.sourceUrl,
    },
    guide: {
      title: guide.title,
      bnTitle: guide.bnTitle,
      intro: guide.intro,
      bnIntro: guide.bnIntro,
      sourceUrl: guide.sourceUrl,
      sourceLabel: guide.sourceLabel,
      totalFeeLabel: guide.totalFeeLabel,
      summaryDocuments: guide.summaryDocuments,
      steps: guide.steps,
    },
    completedStepKeys,
    progress: {
      completedCount: completedStepKeys.length,
      total: counts.total,
      percent: progressPercent(completedStepKeys.length, counts.total),
      remaining: remainingLabel(guide, completedStepKeys.length),
      currentKey: currentStepKey(guide.steps, completedStepKeys),
      online: counts.online,
      person: counts.person,
    },
  };
}

export type WalkthroughListData = Awaited<ReturnType<typeof loadWalkthroughList>>;
export type WalkthroughData = Awaited<ReturnType<typeof loadWalkthrough>>;
