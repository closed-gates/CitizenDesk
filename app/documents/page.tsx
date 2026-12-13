import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadTrackedDocumentsPage } from "@/controllers/tracked-documents";
import { TrackedDocumentsView } from "@/views/tracked-documents-view";

export const metadata: Metadata = { title: "Deadlines" };
export const instant = false;

export default async function DocumentsPage() {
  const data = await loadTrackedDocumentsPage();
  if (data.forbidden) notFound();
  return <TrackedDocumentsView name={data.name} services={data.services} today={data.today} />;
}
