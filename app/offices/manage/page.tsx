import type { Metadata } from "next";
import { loadOfficeManagement } from "@/controllers/offices";
import { OfficeManageView } from "@/views/office-manage-view";

export const metadata: Metadata = { title: "Manage offices" };
export const instant = false;

export default async function ManageOfficesPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; add?: string }>;
}) {
  return <OfficeManageView {...await loadOfficeManagement(searchParams)} />;
}
