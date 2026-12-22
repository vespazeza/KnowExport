import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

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

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_SEED_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
    await client.user.upsert({
      where: { email },
      update: {},
      create: {
        name: 'ผู้ดูแลระบบ',
        email,
        passwordHash: await bcrypt.hash(process.env.ADMIN_SEED_PASSWORD, 10),
        role: 'ADMIN',
      },
    })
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
