import type { Metadata } from "next";
import { loadDirectorySearch } from "@/controllers/directory";
import { DirectorySearchView } from "@/views/directory-search-view";

export const metadata: Metadata = { title: "Search services" };
export const instant = false;

export default async function DirectorySearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const category = typeof params.category === "string" ? params.category : undefined;
  return <DirectorySearchView {...await loadDirectorySearch({ query, category })} />;
}
