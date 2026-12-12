import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
const email = process.argv[2]?.toLowerCase();
if (!email) {
  console.error("Usage: node scripts/tmp-check-auth-user.mjs <email>");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();

const profile = await client.query(
  `SELECT "userId", email, role, status, name FROM "Profile" WHERE lower(email) = $1`,
  [email],
);
console.log("profile:", profile.rows);

const authUser = await client.query(
  `SELECT id, email, name, "emailVerified", "createdAt" FROM neon_auth."user" WHERE lower(email) = $1`,
  [email],
);
console.log("auth user:", authUser.rows);

if (authUser.rows[0]) {
  const accounts = await client.query(
    `SELECT id, "accountId", "providerId", "userId", (password IS NOT NULL) AS has_password
     FROM neon_auth."account" WHERE "userId" = $1`,
    [authUser.rows[0].id],
  );
  console.log("accounts:", accounts.rows);
}

await client.end();
