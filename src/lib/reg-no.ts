import type { Prisma } from '@prisma/client'
import { toBuddhistYear } from '@/lib/buddhist-date'

// Race-safe: Postgres holds a row lock for the duration of this upsert
// inside a transaction, so two concurrent transactions calling this
// serialize on the RegNoCounter row for this year — the second one's
// upsert blocks until the first commits or rolls back, then sees the
// incremented value. No separate advisory lock is needed.
export async function generateRegNo(tx: Prisma.TransactionClient): Promise<string> {
  const year = toBuddhistYear(new Date())
  const counter = await tx.regNoCounter.upsert({
    where: { year },
    create: { year, seq: 1 },
    update: { seq: { increment: 1 } },
  })
  return `KB-${year}-${String(counter.seq).padStart(4, '0')}`
}
