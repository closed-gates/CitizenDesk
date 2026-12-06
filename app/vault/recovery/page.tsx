import type { Metadata } from "next";
import { loadVaultRecoveryList } from "@/controllers/vault";
import { VaultRecoveryView } from "@/views/vault-recovery-view";

export const metadata: Metadata = { title: "Vault recovery" };
export const instant = false;

export default async function VaultRecoveryPage() {
  return <VaultRecoveryView {...await loadVaultRecoveryList()} />;
}
