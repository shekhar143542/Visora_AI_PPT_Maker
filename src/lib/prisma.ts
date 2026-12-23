import { PrismaClient } from "../generated/prisma";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

// In development one client is kept across reloads. After "prisma generate" the kept one is outdated
// and does not know new tables, so it is only reused while it matches the current code.
const kept = globalForPrisma.prisma;

export const prisma =
  (kept instanceof PrismaClient ? kept : null) ??
  new PrismaClient({
    log: ["query", "error", "warn"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Export as client for backward compatibility
export const client = prisma;
