import type { Metadata } from "next";
import { loadChecklist } from "@/controllers/checklist";
import { ChecklistView } from "@/views/checklist-view";

export const metadata: Metadata = { title: "Document checklist" };
export const instant = false;

export default async function ChecklistPage({ params }: { params: Promise<{ slug: string }> }) {
  return <ChecklistView {...await loadChecklist((await params).slug)} />;
}
