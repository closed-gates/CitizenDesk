import type { Metadata } from "next";
import { loadVault } from "@/controllers/vault";
import { VaultView } from "@/views/vault-view";

export const metadata: Metadata = { title: "Document vault" };
export const instant = false;

export default async function VaultPage() {
  return <VaultView {...await loadVault()} />;
}
