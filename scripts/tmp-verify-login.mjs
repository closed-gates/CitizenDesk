import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const email = process.argv[2]?.toLowerCase();
const password = process.argv[3] ?? "";
const baseUrl = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, "");
if (!email || !password || !baseUrl) {
  console.error("Usage: node scripts/tmp-verify-login.mjs <email> <password>");
  process.exit(1);
}

const res = await fetch(`${baseUrl}/sign-in/email`, {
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
const body = await res.json().catch(() => ({}));
console.log("status:", res.status);
console.log("ok:", Boolean(body?.user?.id));
if (body?.error) console.log("error:", body.error);
if (body?.user?.id) console.log("userId:", body.user.id);