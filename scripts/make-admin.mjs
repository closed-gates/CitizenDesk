// Promote an existing account to admin on the Neon branch that is currently checked out.
// Admins cannot sign up as admins; this is the only way to create one.
//   npm run make-admin -- someone@example.com
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
const email = process.argv[2]?.toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- <email of an account that has already signed up>");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();
const { rowCount } = await client.query(
  `UPDATE "Profile" SET role = 'ADMIN', status = 'ACTIVE', "updatedAt" = now() WHERE email = $1`,
  [email],
);
await client.end();

console.log(
  rowCount
    ? `${email} is now an admin on Neon branch "${process.env.NEON_BRANCH}".`
    : `No account with email ${email} on branch "${process.env.NEON_BRANCH}". Sign up first, then run this again.`,
);
process.exit(rowCount ? 0 : 1);
