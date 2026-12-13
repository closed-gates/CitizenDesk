import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();
const a = await client.query(
  `SELECT id, "userId", "applicationId", status, "reschedulePending" FROM "Appointment" WHERE id = $1`,
  ["cmxc8q3ef00076sf3bb1845mg"],
);
console.log("appointment", a.rows[0]);
if (a.rows[0]?.applicationId) {
  const app = await client.query(`SELECT id, "userId", "formSlug", status FROM "Application" WHERE id = $1`, [
    a.rows[0].applicationId,
  ]);
  console.log("application", app.rows[0]);
} else {
  console.log("applicationId is null");
}
await client.end();
