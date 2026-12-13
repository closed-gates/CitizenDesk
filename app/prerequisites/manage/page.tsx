import type { Metadata } from "next";
import { loadPrerequisiteEditor } from "@/controllers/prerequisites";
import { PrerequisiteManager } from "@/views/prerequisite-manager";

export const metadata: Metadata = { title: "Manage prerequisites" };
export const instant = false;

export default async function PrerequisiteManagePage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  return <PrerequisiteManager {...await loadPrerequisiteEditor((await searchParams).service)} />;
}
