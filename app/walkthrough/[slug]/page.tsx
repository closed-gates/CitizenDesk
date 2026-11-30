import type { Metadata } from "next";
import { loadWalkthrough } from "@/controllers/walkthrough";
import { WalkthroughView } from "@/views/walkthrough-view";

export const metadata: Metadata = { title: "Step-by-step guide" };
export const instant = false;

export default async function WalkthroughPage({ params }: { params: Promise<{ slug: string }> }) {
  return <WalkthroughView {...await loadWalkthrough((await params).slug)} />;
}
