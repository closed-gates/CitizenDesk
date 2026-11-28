import type { Metadata } from "next";
import { loadDirectoryIndex } from "@/controllers/directory";
import { DirectoryIndexView } from "@/views/directory-index-view";

export const metadata: Metadata = { title: "Service directory" };
export const instant = false;

export default async function DirectoryPage() {
  return <DirectoryIndexView {...await loadDirectoryIndex()} />;
}
