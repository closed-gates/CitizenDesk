import { defineConfig } from "@neon/config/v1";

// Declares the Neon services every branch of this project carries.
// Apply with `neon deploy`; new branches created by `neon checkout <name> --create` inherit it.
export default defineConfig({
  auth: true, // Managed Better Auth (users and sessions in the neon_auth schema)
  buckets: {
    // Citizen document vault. Private: every read and write needs a credential.
    "citizen-vault": { access: "private" },
  },
  functions: {
    vaultpurge: { name: "Vault deleted document cleanup", source: "./functions/vaultpurge.ts" },
  },
  triggers: {
    "purge-expired-vault-documents": {
      type: "schedule",
      function: "vaultpurge",
      cron: "0 0 * * *",
      functionPath: "/purge",
    },
  },
});
