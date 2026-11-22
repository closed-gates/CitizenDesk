import type { Metadata } from "next";
import { loadForm } from "@/controllers/forms";
import { ApplicationFormView } from "@/views/application-form-view";

export const metadata: Metadata = { title: "Application form" };
export const instant = false;

export default async function FormPage({ params }: { params: Promise<{ slug: string }> }) {
  return <ApplicationFormView {...await loadForm((await params).slug)} />;
}
