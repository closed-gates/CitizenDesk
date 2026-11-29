import { config } from "dotenv";
import pg from "pg";
config({ path: ".env.local", quiet: true });
if (process.env.NEON_BRANCH !== "dev") throw new Error("Fee test schedules may only be seeded on dev.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  await pool.query(`INSERT INTO "FeeSchedule"
    ("slug", "name", "currency", "baseCents", "expressCents", "standardMin", "standardMax", "expressMin", "expressMax", "lateShortCents", "lateLongCents")
    VALUES ('national-id', 'National ID renewal', 'BDT', 3500, 2200, 7, 10, 2, 3, 800, 1500),
           ('e-passport', 'e-Passport renewal', 'BDT', 6000, 3000, 10, 15, 3, 5, 1200, 2000)
    ON CONFLICT ("slug") DO NOTHING`);
  await pool.query(`UPDATE "FeeSchedule" SET "currency" = 'BDT'
    WHERE "sample" = true AND "currency" = 'USD'
      AND "slug" IN ('national-id', 'e-passport')`);
  console.log("Demo fee schedules available on dev in BDT.");
} finally { await pool.end(); }
