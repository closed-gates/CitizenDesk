import type { Metadata } from "next";
import { loadComplaintList } from "@/controllers/complaints";
import { ComplaintListView } from "@/views/complaint-list-view";

export const metadata: Metadata = { title: "Complaints" };
export const instant = false;

export default async function ComplaintsPage() {
  return <ComplaintListView {...await loadComplaintList()} />;
}
