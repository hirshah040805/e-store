import { PrismaClient } from "@prisma/client"
import { assertSafeDatabaseConfig } from "./db-guard"

assertSafeDatabaseConfig()

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const cached = globalForPrisma.prisma
const isStaleDevClient =
  process.env.NODE_ENV !== "production" &&
  cached !== undefined &&
  (typeof (cached as unknown as Record<string, unknown>).headerConfig === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).mediaAsset === "undefined")

if (isStaleDevClient && cached) {
  void cached.$disconnect().catch(() => {})
}

export const prisma =
  !isStaleDevClient && cached
    ? cached
    : new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      })

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}
