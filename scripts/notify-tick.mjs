import "dotenv/config";

const base = process.env.STRIPE_APP_URL || process.env.APP_URL || "http://localhost:3000";
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET missing");
  process.exit(1);
}

const response = await fetch(`${base.replace(/\/$/, "")}/api/cron/notifications`, {
  method: "POST",
  headers: { Authorization: `Bearer ${secret}` },
});
const text = await response.text();
console.log(response.status, text);
if (!response.ok) process.exit(1);
