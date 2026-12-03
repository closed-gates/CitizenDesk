import type { Metadata } from "next";
import { loadWalkthroughManagement } from "@/controllers/walkthrough-manage";
import { WalkthroughManageView } from "@/views/walkthrough-manage-view";

export const metadata: Metadata = { title: "Manage walkthroughs" };
export const instant = false;

export default async function WalkthroughManagePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; add?: string; error?: string }>;
}) {
  return <WalkthroughManageView {...await loadWalkthroughManagement(searchParams)} />;
}
