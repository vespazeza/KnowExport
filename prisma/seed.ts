import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

export const TOPIC_NAMES = [
  'ถิ่นกำเนิดสินค้า',
  'พิธีการศุลกากร',
  'มาตรการคู่ค้า',
  'ใบอนุญาตส่งออก',
  'สิทธิ FTA',
  'ตลาดและกิจกรรม',
]

const prisma = new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })

export async function runSeed(client: PrismaClient = prisma) {
  for (const name of TOPIC_NAMES) {
    await client.topic.upsert({ where: { name }, update: {}, create: { name } })
  }
}

if (require.main === module) {
  runSeed()
    .catch((e) => {
      console.error(e)
      process.exitCode = 1
    })
    .finally(async () => {
      await prisma.$disconnect()
    })
}
