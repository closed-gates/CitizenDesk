import type { Metadata } from "next";
import { loadPrerequisiteIndex, makePrerequisiteResult } from "@/controllers/prerequisites";
import { PrerequisiteIndex } from "@/views/prerequisite-index";

export const metadata: Metadata = { title: "Prerequisite analyzer" };
export const instant = false;

export default async function PrerequisitePage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const data = await loadPrerequisiteIndex((await searchParams).service);
  return <PrerequisiteIndex {...data} initial={data.selected ? makePrerequisiteResult(data.selected.questions) : null} />;
}
