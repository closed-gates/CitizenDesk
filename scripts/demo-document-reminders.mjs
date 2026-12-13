// Seed near-expiry documents + inbox reminders for Lucia Caminos (Neon dev).
//   npm run demo:documents
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";
import {
  documentExpiryReminderCopy,
  expiryOffsets,
  expiryReminderDueAt,
  formatExpiryDateLabel,
  hashReference,
  maskReference,
} from "../models/notification-rules.ts";
import { inAppEventKey } from "../models/in-app-notification-rules.ts";

const env = parse(readFileSync(new URL("../.env.local", import.meta.url)));
if (env.NEON_BRANCH !== "dev") throw new Error("Document reminder demos require Neon dev.");

const db = new pg.Client({ connectionString: env.DATABASE_URL.replace("sslmode=require", "sslmode=verify-full") });
const DEMO_PREFIX = "citizendesk-doc-demo";
const LUCIA_EMAIL = "luciajason@gmail.com";

function addDays(day, days) {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function cuidLike(label) {
  return `${DEMO_PREFIX}-${label}-${createHash("sha1").update(label).digest("hex").slice(0, 10)}`;
}

await db.connect();
try {
  await db.query("BEGIN");
  const {
    rows: [lucia],
  } = await db.query(
    `SELECT "userId", name FROM "Profile" WHERE email = $1 AND role = 'CITIZEN' AND status = 'ACTIVE'`,
    [LUCIA_EMAIL],
  );
  if (!lucia) throw new Error(`Citizen ${LUCIA_EMAIL} (Lucia Caminos) was not found on Neon dev.`);

  const {
    rows: [clock],
  } = await db.query(`SELECT to_char(now() AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS day`);
  const today = clock.day;

  const demos = [
    {
      key: "passport",
      serviceSlug: "e-passport",
      type: "PASSPORT",
      reference: "BP078654321",
      daysUntilExpiry: 7,
      issueYearsAgo: 5,
    },
    {
      key: "trade",
      serviceSlug: "trade-licence",
      type: "TRADE_LICENCE",
      reference: "TL-DHK-445566",
      daysUntilExpiry: 14,
      issueYearsAgo: 1,
    },
    {
      key: "driving",
      serviceSlug: "driving-licence",
      type: "DRIVING_LICENCE",
      reference: "DL-BD-998877",
      daysUntilExpiry: 30,
      issueYearsAgo: 3,
    },
    {
      key: "fitness",
      serviceSlug: "vehicle-registration",
      type: "VEHICLE_FITNESS",
      reference: "VF-2024-1122",
      daysUntilExpiry: 1,
      issueYearsAgo: 1,
    },
  ];

  const { rows: serviceNames } = await db.query(
    `SELECT slug, name FROM "Service" WHERE slug = ANY($1::text[])`,
    [demos.map((d) => d.serviceSlug)],
  );
  const nameBySlug = new Map(serviceNames.map((row) => [row.slug, row.name]));

  // Remove previous demo rows and their scheduled inbox items for Lucia.
  const { rows: oldDocs } = await db.query(
    `SELECT id, "cycleId" FROM "TrackedDocument" WHERE "userId" = $1 AND id LIKE $2`,
    [lucia.userId, `${DEMO_PREFIX}-%`],
  );
  for (const doc of oldDocs) {
    await db.query(`UPDATE "NotificationOutbox" SET status = 'CANCELLED', "lockedAt" = NULL, "lockedBy" = NULL
      WHERE "cycleId" = $1 AND status IN ('PENDING', 'FAILED')`, [doc.cycleId]);
    await db.query(`DELETE FROM "InAppNotification" WHERE "userId" = $1 AND "sourceKind" = 'document' AND ("sourceId" = $2 OR "sourceId" LIKE $3)`, [
      lucia.userId,
      doc.id,
      `${doc.id}:%`,
    ]);
    await db.query(`DELETE FROM "TrackedDocument" WHERE id = $1`, [doc.id]);
  }

  const prefs = await db.query(`SELECT timezone, "sendHour" FROM "NotificationPreference" WHERE "userId" = $1`, [
    lucia.userId,
  ]);
  const timezone = prefs.rows[0]?.timezone ?? "Asia/Dhaka";
  const sendHour = prefs.rows[0]?.sendHour ?? 9;

  let reminders = 0;
  for (const demo of demos) {
    const id = cuidLike(demo.key);
    const cycleId = randomUUID();
    const expiryOn = addDays(today, demo.daysUntilExpiry);
    const issueOn = addDays(expiryOn, -365 * demo.issueYearsAgo);
    const masked = maskReference(demo.reference);
    const hashed = hashReference(demo.reference);

    const title = nameBySlug.get(demo.serviceSlug) ?? demo.serviceSlug;
    await db.query(
      `INSERT INTO "TrackedDocument"
        (id, "userId", "serviceSlug", type, title, "referenceMasked", "referenceHash", "issueOn", "expiryOn", status, "cycleId", "createdAt", "updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::date,'ACTIVE',$10,now(),now())`,
      [id, lucia.userId, demo.serviceSlug, demo.type, title, masked, hashed, issueOn, expiryOn, cycleId],
    );

    for (const offset of expiryOffsets(demo.type)) {
      const dueAt = expiryReminderDueAt(expiryOn, offset, timezone, sendHour);
      if (!dueAt) continue;
      const copy = documentExpiryReminderCopy({
        documentType: title,
        expiryOn,
        offsetDays: offset,
      });
      const sourceId = `${id}:${offset}`;
      const eventKey = inAppEventKey({
        sourceKind: "document",
        sourceId,
        notificationType: "DOCUMENT_EXPIRY",
        dueAtIso: dueAt.toISOString(),
      });
      await db.query(
        `INSERT INTO "InAppNotification"
          (id, "userId", "eventKey", "notificationType", "sourceKind", "sourceId", title, body, href, "dueAt", "createdAt")
         VALUES ($1,$2,$3,'DOCUMENT_EXPIRY','document',$4,$5,$6,'/dashboard?section=expiry-reminders',$7,now())
         ON CONFLICT ("userId", "eventKey") DO UPDATE SET
           title = EXCLUDED.title, body = EXCLUDED.body, href = EXCLUDED.href, "dueAt" = EXCLUDED."dueAt", "readAt" = NULL`,
        [randomUUID(), lucia.userId, eventKey, sourceId, copy.title, copy.body, dueAt.toISOString()],
      );
      reminders += 1;
    }
  }

  await db.query("COMMIT");
  const dueSoon = demos
    .map((d) => {
      const title = nameBySlug.get(d.serviceSlug) ?? d.serviceSlug;
      return `${title} expires ${formatExpiryDateLabel(addDays(today, d.daysUntilExpiry))} (${d.daysUntilExpiry} day${d.daysUntilExpiry === 1 ? "" : "s"})`;
    })
    .join("; ");
  console.log(`Document reminder demos ready for ${lucia.name}.`);
  console.log(dueSoon);
  console.log(
    `Scheduled ${reminders} Bangladesh-rule expiry reminders. Open the bell while signed in as Lucia.`,
  );
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
