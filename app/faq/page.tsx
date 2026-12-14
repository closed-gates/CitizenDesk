import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Frequently asked questions" };

export default function FaqPage() {
  redirect("/help");
}
