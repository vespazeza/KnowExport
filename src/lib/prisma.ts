import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// Reuse one client across hot reloads in dev; Next.js re-evaluates modules
// on every request in dev mode otherwise, exhausting Postgres connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
