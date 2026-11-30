import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient(
    process.env.NODE_ENV === "development" && process.env.AGNI_DEBUG_SQL === "1"
      ? { log: ["query"] }
      : undefined
  );

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
