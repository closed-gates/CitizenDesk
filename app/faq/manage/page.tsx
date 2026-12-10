import type { Metadata } from "next";
import { loadFaqManagePage } from "@/controllers/faq";
import { FaqManageView } from "@/views/faq-manage-view";

export const metadata: Metadata = { title: "Manage FAQs and citizen questions" };
export const instant = false;

export default async function FaqManagePage() {
  return <FaqManageView {...await loadFaqManagePage()} />;
}
