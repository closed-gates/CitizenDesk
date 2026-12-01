import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

// Reuse the development pool across reloads until Prisma regenerates the client.
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaConstructor?: typeof PrismaClient;
};

export const prisma =
  globalForPrisma.prisma && globalForPrisma.prismaConstructor === PrismaClient
    ? globalForPrisma.prisma
    : new PrismaClient({
        adapter: new PrismaPg({
          // Match pg's strict verification for Neon's sslmode=require URLs.
          connectionString: process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full"),
        }),
      });

if (process.env.NODE_ENV !== "production") {
  if (globalForPrisma.prisma && globalForPrisma.prisma !== prisma) {
    void globalForPrisma.prisma.$disconnect().catch(console.error);
  }
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaConstructor = PrismaClient;
}
