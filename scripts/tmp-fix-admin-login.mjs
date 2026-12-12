// DEV-only: recreate email/password credential for an admin on Neon branch `dev`.
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

if (process.env.NEON_BRANCH !== "dev") {
  console.error("Refusing: NEON_BRANCH must be dev.");
  process.exit(1);
}

const email = (process.argv[2] || process.env.FIX_ADMIN_EMAIL || "").toLowerCase();
const name = process.argv[3] || process.env.FIX_ADMIN_NAME || "Admin";
const password = process.argv[4] || process.env.FIX_ADMIN_PASSWORD || "";
if (!email || password.length < 8) {
  console.error("Set FIX_ADMIN_PASSWORD env or pass: node scripts/tmp-fix-admin-login.mjs <email> <name> <password>");
  process.exit(1);
}

const baseUrl = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, "");
if (!baseUrl) {
  console.error("NEON_AUTH_BASE_URL missing");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();

const existing = await client.query(`SELECT id::text AS id FROM neon_auth."user" WHERE lower(email::text) = $1`, [email]);
if (existing.rows[0]) {
  const id = existing.rows[0].id;
  await client.query(`DELETE FROM neon_auth."session" WHERE "userId" = $1::uuid`, [id]);
  await client.query(`DELETE FROM neon_auth."account" WHERE "userId" = $1::uuid`, [id]);
  await client.query(`DELETE FROM neon_auth."user" WHERE id = $1::uuid`, [id]);
  await client.query(`DELETE FROM "Profile" WHERE "userId" = $1 OR lower(email) = $2`, [id, email]);
  console.log("removed existing auth user + profile");
}

const signup = await fetch(`${baseUrl}/sign-up/email`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    origin: "http://localhost:3000",
    referer: "http://localhost:3000/signup",
  },
  body: JSON.stringify({
    email,
    password,
    name,
    callbackURL: "http://localhost:3000/dashboard",
  }),
});
const signupBody = await signup.json().catch(() => ({}));
const userId = signupBody?.user?.id ? String(signupBody.user.id) : null;
console.log("sign-up:", signup.status, userId ? `user ${userId}` : signupBody);
if (!userId) {
  await client.end();
  process.exit(1);
}

await client.query(
  `INSERT INTO "Profile" ("userId", name, email, role, status, "createdAt", "updatedAt")
   VALUES ($1, $2, $3, 'ADMIN', 'ACTIVE', now(), now())
   ON CONFLICT ("userId") DO UPDATE
     SET role = 'ADMIN', status = 'ACTIVE', email = EXCLUDED.email, name = EXCLUDED.name, "updatedAt" = now()`,
  [userId, name, email],
);

const signIn = await fetch(`${baseUrl}/sign-in/email`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    origin: "http://localhost:3000",
    referer: "http://localhost:3000/login",
  },
  body: JSON.stringify({
    email,
    password,
    callbackURL: "http://localhost:3000/dashboard",
  }),
});
const signInBody = await signIn.json().catch(() => ({}));
console.log("sign-in:", signIn.status, signInBody?.user?.id ? "ok" : signInBody);

const check = await client.query(
  `SELECT u.email::text AS email, p.role, p.status,
          (SELECT count(*)::int FROM neon_auth."account" a WHERE a."userId" = u.id AND a.password IS NOT NULL) AS password_accounts
   FROM neon_auth."user" u
   JOIN "Profile" p ON p."userId" = u.id::text
   WHERE lower(u.email::text) = $1`,
  [email],
);
await client.end();

console.log("profile:", check.rows);
if (signIn.status >= 400) process.exit(1);
console.log("Ready. Log in at http://localhost:3000/login with this email and the password you provided.");
