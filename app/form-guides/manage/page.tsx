import type { Metadata } from "next";
import { loadFormGuideManage } from "@/controllers/form-guides";
import { FormGuideManageView } from "@/views/form-guide-manage-view";

export const metadata: Metadata = { title: "Manage form guides" };
export const instant = false;

export default async function FormGuidesManagePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; add?: string; saved?: string }>;
}) {
  return <FormGuideManageView {...await loadFormGuideManage(searchParams)} />;
}
