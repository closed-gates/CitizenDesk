import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { attachDatabasePool } from "@neon/functions";
import { Pool } from "pg";
import { BUCKET } from "../lib/storage";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
attachDatabasePool(pool);
const storage = new S3Client({ forcePathStyle: true });

const handler = {
  async fetch(request: Request) {
    if (request.method !== "POST" || !request.headers.has("x-neon-trigger-invocation-id"))
      return new Response("Unauthorized", { status: 401 });

    let permanentlyDeleted = 0;
    try {
      while (true) {
        const connection = await pool.connect();
        try {
          await connection.query("BEGIN");
          const { rows } = await connection.query<{ id: string; storageKey: string }>(
            `SELECT "id", "storageKey" FROM "VaultDocument"
             WHERE "deletedAt" <= NOW() - INTERVAL '7 days'
             ORDER BY "deletedAt" LIMIT 100 FOR UPDATE SKIP LOCKED`,
          );
          for (const row of rows)
            await storage.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: row.storageKey }));
          if (rows.length) await connection.query(`DELETE FROM "VaultDocument" WHERE "id" = ANY($1::text[])`, [rows.map(row => row.id)]);
          await connection.query("COMMIT");
          permanentlyDeleted += rows.length;
          if (rows.length < 100) break;
        } catch (error) {
          await connection.query("ROLLBACK").catch(() => {});
          throw error;
        } finally {
          connection.release();
        }
      }
      return Response.json({ permanentlyDeleted });
    } catch (error) {
      console.error("Vault expiry cleanup failed", error);
      return new Response("Cleanup failed", { status: 500 });
    }
  },
};

export default handler;
