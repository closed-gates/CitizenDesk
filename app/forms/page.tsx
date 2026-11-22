import type { Metadata } from "next";
import { loadFormList } from "@/controllers/forms";
import { FormListView } from "@/views/form-list-view";

export const metadata: Metadata = { title: "Application forms" };
export const instant = false;

export default async function FormsPage() {
  return <FormListView {...await loadFormList()} />;
}
