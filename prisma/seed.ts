import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'
import { createLinkItem, findItemByNormalizedUrl } from '@/lib/items'

export const TOPIC_NAMES = [
  'ถิ่นกำเนิดสินค้า',
  'พิธีการศุลกากร',
  'มาตรการคู่ค้า',
  'ใบอนุญาตส่งออก',
  'สิทธิ FTA',
  'ตลาดและกิจกรรม',
]

// Clearly-labeled "(ตัวอย่าง)" example items — never a real announcement —
// so dev/test/e2e environments have real seeded data for duplicate-link
// and search tests, matching the spec's "ข้อมูลตัวอย่างต้องระบุชัดว่า
// 'ตัวอย่าง'" rule.
const EXAMPLE_LINKS = [
  {
    url: 'https://www.dft.go.th',
    title: 'กรมการค้าต่างประเทศ (ตัวอย่าง)',
    topic: 'ถิ่นกำเนิดสินค้า',
    agency: 'dft.go.th',
  },
  {
    url: 'https://www.customs.go.th',
    title: 'กรมศุลกากร (ตัวอย่าง)',
    topic: 'พิธีการศุลกากร',
    agency: 'customs.go.th',
  },
  {
    url: 'https://www.macmap.org',
    title: 'Market Access Map ค้นภาษีและมาตรการนำเข้าปลายทาง (ตัวอย่าง)',
    topic: 'มาตรการคู่ค้า',
    agency: 'macmap.org',
  },
  {
    url: 'https://example.com/kb-2569-0148',
    title: 'หลักเกณฑ์ขอหนังสือรับรองถิ่นกำเนิดสินค้าทางอิเล็กทรอนิกส์ (ตัวอย่าง)',
    topic: 'ถิ่นกำเนิดสินค้า',
    agency: 'ประกาศตัวอย่าง',
  },
]

const prisma = new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })

export async function runSeed(client: PrismaClient = prisma) {
  for (const name of TOPIC_NAMES) {
    await client.topic.upsert({ where: { name }, update: {}, create: { name } })
  }

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_SEED_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
    const admin = await client.user.upsert({
      where: { email },
      update: {},
      create: {
        name: 'ผู้ดูแลระบบ',
        email,
        passwordHash: await bcrypt.hash(process.env.ADMIN_SEED_PASSWORD, 10),
        role: 'ADMIN',
      },
    })

    for (const example of EXAMPLE_LINKS) {
      if (await findItemByNormalizedUrl(example.url)) continue
      const topic = await client.topic.findUniqueOrThrow({ where: { name: example.topic } })
      await createLinkItem({
        url: example.url,
        title: example.title,
        topicId: topic.id,
        agency: example.agency,
        createdById: admin.id,
      })
    }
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
