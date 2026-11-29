import type { Metadata } from "next";
import { loadWalkthroughList } from "@/controllers/walkthrough";
import { WalkthroughListView } from "@/views/walkthrough-list-view";

export const metadata: Metadata = { title: "Step-by-step walkthroughs" };
export const instant = false;

export default async function WalkthroughListPage() {
  return <WalkthroughListView {...await loadWalkthroughList()} />;
}
