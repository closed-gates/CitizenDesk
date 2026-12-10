import type { Metadata } from "next";
import { loadFormGuideDetail } from "@/controllers/form-guides";
import { FormGuideDetailView } from "@/views/form-guide-detail-view";

export const metadata: Metadata = { title: "Form guide" };
export const instant = false;

export default async function FormGuideDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return <FormGuideDetailView {...await loadFormGuideDetail((await params).slug)} />;
}
