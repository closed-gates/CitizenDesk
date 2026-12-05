import type { Metadata } from "next";
import { loadFeeManagement } from "@/controllers/fee-manage";
import { FeeManageView } from "@/views/fee-manage-view";
export const metadata: Metadata = { title: "Manage fee schedules" };
export const instant = false;
export default async function FeeManagePage({ searchParams }: { searchParams: Promise<{ edit?: string; add?: string }> }) {
  return <FeeManageView {...await loadFeeManagement(searchParams)} />;
}
