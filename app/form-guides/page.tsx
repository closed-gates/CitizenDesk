import type { Metadata } from "next";
import { loadFormGuideIndex } from "@/controllers/form-guides";
import { FormGuideIndexView } from "@/views/form-guide-index-view";

export const metadata: Metadata = { title: "Form guides" };
export const instant = false;

export default async function FormGuidesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  return <FormGuideIndexView {...await loadFormGuideIndex(searchParams)} />;
}
