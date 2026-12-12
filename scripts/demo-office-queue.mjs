// Rebuild just the six office-queue demonstration appointments for today's Dhaka date.
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";

const env = parse(readFileSync(new URL("../.env.local", import.meta.url)));
if (env.NEON_BRANCH !== "dev") throw new Error("The office queue demonstration requires Neon dev.");
const db = new pg.Client({ connectionString: env.DATABASE_URL.replace("sslmode=require", "sslmode=verify-full") });
const prefix = "citizendesk-office-queue-demo";
const officeName = "Office queue demonstration";

// Minutes before the demonstration starts. A second WAITING event shows a missed call.
const examples = [
  { key: "arrival", slot: "11:00", history: [] },
  { key: "waiting", slot: "10:30", history: [["WAITING", 15], ["CALLED", 8, 3], ["WAITING", 6]] },
  { key: "called", name: "Demo visitor A", slot: "10:00", history: [["WAITING", 16], ["CALLED", 2, 1]] },
  { key: "serving", name: "Demo visitor B", slot: "09:30", history: [["WAITING", 25], ["CALLED", 8, 2], ["IN_SERVICE", 6, 2]] },
  { key: "completed", name: "Demo visitor C", slot: "09:00", history: [["WAITING", 32], ["CALLED", 27, 2], ["IN_SERVICE", 25, 2], ["COMPLETED", 13, 2]] },
  { key: "cancelled", name: "Demo visitor D", slot: "09:30", history: [["WAITING", 20], ["CANCELLED", 18]] },
];

await db.connect();
try {
  await db.query("BEGIN");
  await db.query("SET LOCAL TIME ZONE 'UTC'");
  await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [prefix]);
  const { rows: [citizen] } = await db.query(`SELECT "userId" FROM "Profile"
    WHERE email = 'citizen.test@citizendesk.test' AND role = 'CITIZEN' AND status = 'ACTIVE'`);
  const { rows: [staff] } = await db.query(`SELECT department FROM "Profile"
    WHERE email = 'employee.test@citizendesk.test' AND role = 'GOV_EMPLOYEE' AND status = 'ACTIVE'`);
  if (!citizen || !staff?.department) throw new Error("The dev citizen and approved employee test accounts are required.");
  const { rows: [form] } = await db.query('SELECT definition FROM "ServiceForm" WHERE department = $1 ORDER BY slug LIMIT 1', [staff.department]);
  if (!form) throw new Error("The demo employee needs a department with a service form.");
  const { rows: [clock] } = await db.query(`SELECT now() AS instant, to_char(now() AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS day`);
  const midnight = Date.parse(clock.day + "T00:00:00+06:00");
  const at = minutes => new Date(Math.max(midnight, +clock.instant - minutes * 60000)).toISOString();
  await db.query(`INSERT INTO "Office" (id,name,department,address,"sourceUrl","handlesDepartmentServices","queueMinutes","updatedAt")
    VALUES ($1,$2,$3,'Development demonstration','',false,12,now())
    ON CONFLICT (id) DO UPDATE SET department = EXCLUDED.department, "queueMinutes" = 12`, [prefix,officeName,staff.department]);

  for (const { key, name, slot, history } of examples) {
    const id = prefix + "-" + key;
    const owner = name ? id + "-citizen" : citizen.userId;
    if (name) await db.query(`INSERT INTO "Profile" ("userId",name,email,role,status,"updatedAt")
      VALUES ($1,$2,'','CITIZEN','ACTIVE',now()) ON CONFLICT ("userId") DO NOTHING`, [owner,name]);

    // Use the supported submission-snapshot path so demo visits need no published service.
    const snapshot = { ...form.definition, slug: id, title: "Office queue demonstration", department: staff.department };
    await db.query(`INSERT INTO "Application" (id,"userId","formSlug","submittedForm","values",status,department,"afterApproval","visitDate","submittedAt","updatedAt")
      VALUES ($1,$2,$1,$3,'{}','APPROVED',$4,'OFFICE_VISIT',$5,now(),now())
      ON CONFLICT (id) DO UPDATE SET "visitDate" = EXCLUDED."visitDate", department = EXCLUDED.department,
      "submittedForm" = EXCLUDED."submittedForm", "userId" = EXCLUDED."userId"`, [id,owner,snapshot,staff.department,clock.day]);
    const last = history.at(-1);
    await db.query(`INSERT INTO "Appointment" (id,"applicationId","userId","officeId","visitOn","slotStart","queueCompletedOn","updatedAt")
      VALUES ($1,$1,$2,$3,$4,$5,$6,now())
      ON CONFLICT (id) DO UPDATE SET "officeId" = EXCLUDED."officeId", "userId" = EXCLUDED."userId",
      "visitOn" = EXCLUDED."visitOn", "slotStart" = EXCLUDED."slotStart", "queueCompletedOn" = EXCLUDED."queueCompletedOn",
      status = 'CONFIRMED', "reschedulePending" = false, reason = '', "updatedAt" = now()`,
      [id,owner,prefix,clock.day,slot,last?.[0] === "COMPLETED" ? clock.day : null]);
    await db.query('DELETE FROM "QueueToken" WHERE "appointmentId" = $1 AND "officeId" = $2', [id,prefix]);
    if (!last) continue;
    const { rows: [token] } = await db.query(`INSERT INTO "QueueToken" ("appointmentId","officeId",day,"prioritySlot","queuedAt",stage,desk)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [id,prefix,clock.day,slot,at(key === "waiting" ? last[1] : history[0][1]), last[0],last[2] ?? null]);
    for (const [stage, minutes, desk] of history) {
      await db.query('INSERT INTO "QueueEvent" ("tokenId",stage,at,desk) VALUES ($1,$2,$3,$4)', [token.id,stage,at(minutes),desk ?? null]);
    }
  }
  await db.query("COMMIT");
  console.log(`${officeName} ready for ${clock.day} in Dhaka. Open Offices & visits → Office queue.`);
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}

