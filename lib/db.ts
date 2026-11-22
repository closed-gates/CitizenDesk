import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

// One client per process; the global survives Next.js hot reloads in dev.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      // Neon URLs say sslmode=require, which pg already treats as verify-full and warns about.
      // Saying verify-full keeps that (strictest) behaviour and silences the warning.
      connectionString: process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full"),
    }),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
