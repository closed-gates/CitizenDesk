import type { Metadata } from "next";
import { loadFaqPage } from "@/controllers/faq";
import { FaqView } from "@/views/faq-view";

export const metadata: Metadata = { title: "Frequently asked questions" };
export const instant = false;

export default async function FaqPage() {
  return <FaqView {...await loadFaqPage()} />;
}
