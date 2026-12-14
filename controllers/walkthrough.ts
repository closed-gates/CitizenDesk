// CONTROLLER: page loaders for step-by-step walkthroughs (Module 1, member 2).
// Citizens save checkbox progress; staff can open the same guide to preview it.
import { notFound } from "next/navigation";
import { canManageWalkthrough, canSaveProgress, catalogScope } from "@/models/roles";
import { findServiceBySlug } from "@/models/service";
import {
  currentStepKey,
  feeChoicesForGuide,
  modeCounts,
  progressPercent,
  remainingLabel,
  stepRequiresPayment,
} from "@/models/walkthrough";
import { getCompletedKeys } from "@/models/walkthrough-progress";
import { getWalkthroughRecord, listWalkthroughRecords } from "@/models/walkthrough-record";
import { requireProfile } from "./session";

export async function loadWalkthroughList() {
  const profile = await requireProfile();
  const guides = await listWalkthroughRecords();
  return {
    viewer: { name: profile.name, role: profile.role },
    canManage: catalogScope(profile) !== undefined,
    services: guides.map((guide) => ({
      slug: guide.slug,
      name: guide.serviceName,
      title: guide.title,
      category: guide.category,
      summary: guide.intro,
      stepCount: guide.steps.length,
      totalFeeLabel: guide.totalFeeLabel,
    })),
  };
}

export async function loadWalkthrough(slug: string) {
  const profile = await requireProfile();
  const [service, guide] = [await findServiceBySlug(slug), await getWalkthroughRecord(slug)];
  if (!service || !guide) notFound();

  const canSave = canSaveProgress(profile);
  const completedStepKeys = canSave ? await getCompletedKeys(profile.userId, service.id, guide.steps) : [];
  const counts = modeCounts(guide.steps);

  return {
    viewer: { name: profile.name, role: profile.role },
    canSave,
    canEdit: canManageWalkthrough(profile, guide.department),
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
      feeChoices: feeChoicesForGuide(guide.slug, guide.feeChoices),
      summaryDocuments: guide.summaryDocuments,
      steps: guide.steps.map((step) => ({
        ...step,
        showFee: stepRequiresPayment(step.fee),
      })),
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
