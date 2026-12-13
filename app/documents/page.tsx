import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadTrackedDocumentsPage } from "@/controllers/tracked-documents";
import { TrackedDocumentsView } from "@/views/tracked-documents-view";

export const metadata: Metadata = { title: "Deadlines" };
export const instant = false;

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const data = await loadTrackedDocumentsPage(notice);
  if (data.forbidden) notFound();
  return (
    <TrackedDocumentsView
      name={data.name}
      services={data.services}
      today={data.today}
      notice={data.notice}
    />
  );
}
