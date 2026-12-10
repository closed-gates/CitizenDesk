import type { Metadata } from "next";
import { loadHelpManagePage } from "@/controllers/help";
import { HelpManageView } from "@/views/help-manage-view";

export const metadata: Metadata = { title: "Manage Help Center" };
export const instant = false;

export default async function HelpManagePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; add?: string; saved?: string }>;
}) {
  return <HelpManageView {...await loadHelpManagePage(searchParams)} />;
}
