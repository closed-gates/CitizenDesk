import tls from "node:tls";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

// Node 22+ TLSv1.3 ClientHello can hang on some local networks/middleboxes; cap at TLSv1.2 in dev.
if (process.env.NODE_ENV !== "production") {
  tls.DEFAULT_MAX_VERSION = "TLSv1.2";
}

const TRANSIENT_DB_ERROR_PATTERNS = [
  "Client network socket disconnected before secure TLS connection was established",
  "Connection terminated due to connection timeout",
  "Connection terminated unexpectedly",
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "EAI_AGAIN",
];

function isTransientConnectionError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return TRANSIENT_DB_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

function createPrismaClient() {
  const base = new PrismaClient({
    adapter: new PrismaPg({
      // Match pg's strict verification for Neon's sslmode=require URLs.
      connectionString: process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full"),
      connectionTimeoutMillis: 15_000,
      idleTimeoutMillis: 30_000,
      keepAlive: true,
      max: 5,
    }),
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const delaysMs = [250, 600];
          for (let attempt = 0; ; attempt++) {
            try {
              return await query(args);
            } catch (err) {
              if (attempt >= delaysMs.length || !isTransientConnectionError(err)) {
                throw err;
              }
              await new Promise((resolve) => setTimeout(resolve, delaysMs[attempt]));
            }
          }
        },
      },
    },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;

// Reuse the development pool across reloads until Prisma regenerates the client.
const globalForPrisma = globalThis as unknown as {
  prisma?: ExtendedPrismaClient;
  prismaConstructor?: typeof PrismaClient;
};

export const prisma: ExtendedPrismaClient =
  globalForPrisma.prisma && globalForPrisma.prismaConstructor === PrismaClient
    ? globalForPrisma.prisma
    : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  if (globalForPrisma.prisma && globalForPrisma.prisma !== prisma) {
    void globalForPrisma.prisma.$disconnect().catch(console.error);
  }
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaConstructor = PrismaClient;
}
