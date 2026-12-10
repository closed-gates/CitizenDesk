import type { Metadata } from "next";
import { loadHelpCenterPage } from "@/controllers/help";
import { HelpCenterView } from "@/views/help-center-view";

export const metadata: Metadata = { title: "Help center" };
export const instant = false;

export default async function HelpCenterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; topic?: string; service?: string }>;
}) {
  return <HelpCenterView {...await loadHelpCenterPage(searchParams)} />;
}
