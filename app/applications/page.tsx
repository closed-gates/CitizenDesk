import type { Metadata } from "next";
import { loadApplicationList } from "@/controllers/applications";
import { ApplicationListView } from "@/views/application-list-view";

export const metadata: Metadata = { title: "Applications" };
export const instant = false;

export default async function ApplicationsPage() {
  return <ApplicationListView {...await loadApplicationList()} />;
}
