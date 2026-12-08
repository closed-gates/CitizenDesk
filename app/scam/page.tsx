import type { Metadata } from "next";
import { loadScamShieldPage } from "@/controllers/scam";
import { ScamShieldView } from "@/views/scam-shield-view";

export const metadata: Metadata = { title: "Scam Shield" };
export const instant = false;

export default async function ScamShieldPage() {
  return <ScamShieldView {...await loadScamShieldPage()} />;
}
