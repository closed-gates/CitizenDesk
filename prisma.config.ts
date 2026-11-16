import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// `neon checkout <branch>` writes the branch's connection strings into .env.local,
// so Prisma always targets whichever Neon branch is checked out.
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations need the direct (unpooled) connection.
  datasource: { url: env("DATABASE_URL_UNPOOLED") },
});
