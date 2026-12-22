import type { PrismaClient } from '@prisma/client'

// Deletes every table this test suite touches, in FK-dependency order
// (deepest children first). Centralized so adding a new child table (e.g.
// Summary/Media once a later phase populates them for real) only needs
// updating here, not in every integration test file's own beforeEach —
// that duplication is exactly what let FileAsset rows (created by a real
// e2e upload) start blocking `item.deleteMany()` in three different files
// at once.
export async function resetDb(prisma: PrismaClient): Promise<void> {
  await prisma.auditLog.deleteMany()
  await prisma.summaryPoint.deleteMany()
  await prisma.summary.deleteMany()
  await prisma.media.deleteMany()
  await prisma.fileAsset.deleteMany()
  await prisma.item.deleteMany()
  await prisma.user.deleteMany()
  await prisma.topic.deleteMany()
}
