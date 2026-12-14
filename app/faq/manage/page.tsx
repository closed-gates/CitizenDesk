import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Manage FAQs and citizen questions" };

export default function FaqManagePage() {
  redirect("/help/manage");
}
