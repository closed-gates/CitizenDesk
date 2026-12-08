import type { Metadata } from "next";
import { loadComplaintLetter } from "@/controllers/complaints";
import { ComplaintLetterView } from "@/views/complaint-letter-view";

export const metadata: Metadata = { title: "Complaint letter" };
export const instant = false;

export default async function ComplaintLetterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ComplaintLetterView {...await loadComplaintLetter(id)} />;
}
