import type { Metadata } from "next";
import { loadComplaintDetail } from "@/controllers/complaints";
import { ComplaintDetailView } from "@/views/complaint-detail-view";

export const metadata: Metadata = { title: "Complaint" };
export const instant = false;

export default async function ComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ComplaintDetailView {...await loadComplaintDetail(id)} />;
}
