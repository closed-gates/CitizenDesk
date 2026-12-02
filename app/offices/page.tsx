import type { Metadata } from "next";
import { loadOfficeLocator } from "@/controllers/offices";
import { OfficeLocatorView } from "@/views/office-locator-view";

export const metadata: Metadata = { title: "Office locator" };
export const instant = false;

export default async function OfficesPage({ searchParams }: { searchParams: Promise<{ service?: string; office?: string }> }) {
  return <OfficeLocatorView {...await loadOfficeLocator(searchParams)} />;
}
