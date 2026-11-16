// Promote the database SCHEMA from dev to production (Neon branch `main`).
// Applies the committed Prisma migrations only: tables, columns, enums, indexes.
// It never copies rows, so test data and test accounts stay on `dev`.
//   npm run db:promote
// Your local checkout stays on `dev`; nothing in .env.local changes.
import { execSync } from "node:child_process";

// Only reviewed, merged migrations may reach production.
const git = (args) => execSync(`git ${args}`, { encoding: "utf8" }).trim();
if (git("branch --show-current") !== "main" || git("status --porcelain prisma")) {
  console.error("Refusing to promote: switch to git branch main with no uncommitted changes under prisma/.");
  process.exit(1);
}

const url = execSync("npx neon connection-string main", { encoding: "utf8" }).trim();
if (!url.startsWith("postgres")) {
  console.error("Could not read the production connection string. Run `npx neon login` and try again.");
  process.exit(1);
}

console.log("Applying committed migrations to Neon branch `main` (production)…");
// prisma.config.ts reads DATABASE_URL_UNPOOLED; a value already in the environment wins over .env.local.
execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL_UNPOOLED: url } });
