import type { Metadata } from "next";
import { loadServiceList } from "@/controllers/checklist";
import { ServiceListView } from "@/views/service-list-view";

export const metadata: Metadata = { title: "Document checklist" };
export const instant = false;

export default async function ChecklistIndexPage() {
  return <ServiceListView {...await loadServiceList()} />;
}
