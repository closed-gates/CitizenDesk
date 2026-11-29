import type { Metadata } from "next";
import { loadServiceDetail } from "@/controllers/directory";
import { ServiceDetailView } from "@/views/service-detail-view";

export const metadata: Metadata = { title: "Service details" };
export const instant = false;

export default async function ServiceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return <ServiceDetailView {...await loadServiceDetail((await params).slug)} />;
}
