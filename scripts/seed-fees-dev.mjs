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
  // Every directory service gets a demo schedule. Additional services reuse the design's
  // sample amounts; these values do not represent official fees or exemptions.
  await pool.query(`INSERT INTO "FeeSchedule"
    ("slug", "name", "currency", "baseCents", "expressCents",
     "standardMin", "standardMax", "expressMin", "expressMax",
     "lateShortCents", "lateLongCents", "sample")
    SELECT "slug", "name", 'BDT', 3500, 2200, 7, 10, 2, 3, 800, 1500, true
    FROM "Service" WHERE NOT archived AND EXISTS (SELECT 1 FROM "ServiceForm" WHERE slug = "Service".slug)
    ON CONFLICT ("slug") DO NOTHING`);
  console.log("Demo BDT fee schedules available for all directory services on dev.");
} finally { await pool.end(); }
