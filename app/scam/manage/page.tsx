import type { Metadata } from "next";
import { loadScamManagePage } from "@/controllers/scam";
import { ScamAdminView } from "@/views/scam-admin-view";

export const metadata: Metadata = { title: "Scam Shield management" };
export const instant = false;

export default async function ScamManagePage() {
  return <ScamAdminView {...await loadScamManagePage()} />;
}
