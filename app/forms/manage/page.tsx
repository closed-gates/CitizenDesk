import { loadCatalog } from "@/controllers/catalog";
import { CatalogView } from "@/views/catalog-view";

export const metadata = { title: "Manage services and forms" };
export const instant = false;

export default async function CatalogManagement({ searchParams }: { searchParams: Promise<{ edit?: string; add?: string }> }) {
  return <CatalogView {...await loadCatalog(searchParams)} />;
}
