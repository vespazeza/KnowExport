import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'
import { createLinkItem, findItemByNormalizedUrl } from '@/lib/items'

// E-Claim / HOSxP knowledge taxonomy — replaces the original export/customs
// categories now that this instance is used for health-fund claim data.
// `description` seeds Topic.description (shown in settings as "what this
// topic tracks").
export const TOPICS = [
  {
    name: 'ข่าวสารและประกาศกองทุน',
    description: 'ข่าวประชาสัมพันธ์ ประกาศใหม่ หนังสือเวียน ข้อสั่งการ และแนวทางปฏิบัติ',
  },
  {
    name: 'นโยบายและหลักเกณฑ์การเบิกจ่าย',
    description: 'นโยบายการเบิกชดเชย เงื่อนไขการใช้สิทธิ หลักเกณฑ์การจ่ายเงิน และการปรับเปลี่ยนสิทธิประโยชน์',
  },
  {
    name: 'อัตราค่าบริการและการชดเชย',
    description: 'อัตราการจ่ายชดเชย ค่าบริการทางการแพทย์ Fee Schedule อัตราค่ายาและเวชภัณฑ์',
  },
  {
    name: 'รหัสมาตรฐานและข้อมูลอ้างอิง',
    description: 'รหัสโรค ICD-10, รหัสหัตถการ, Drug Catalog, รหัสยา, รหัสรายการค่ารักษา และรหัสหน่วยบริการ',
  },
  {
    name: 'รูปแบบและมาตรฐานการส่งข้อมูล',
    description: 'โครงสร้างไฟล์นำเข้า-ส่งออก, Data Format, XML, JSON, CSV, API, Field Mapping และการปรับปรุงโครงสร้างข้อมูล',
  },
  {
    name: 'เงื่อนไขและกระบวนการเคลม',
    description: 'ขั้นตอนการส่งเคลม OPD/IPD, เงื่อนไขการเบิก, เอกสารประกอบการเบิก และระยะเวลาการส่งข้อมูล',
  },
  {
    name: 'การตรวจสอบและผลการส่งข้อมูล',
    description: 'ผลการตรวจสอบข้อมูล ผ่าน/ไม่ผ่าน สาเหตุการ Reject ข้อมูลติด C และแนวทางแก้ไข',
  },
  {
    name: 'การจ่ายชดเชยและการเงิน',
    description: 'ผลการอนุมัติเบิก ยอดเงินชดเชย Statement การโอนเงิน การเรียกคืนเงิน และการติดตามยอดค้างจ่าย',
  },
  {
    name: 'การเปลี่ยนแปลงระบบและเทคนิค',
    description: 'การปรับปรุงระบบ E-Claim, API, Web Service, Version ระบบ และการปิดปรับปรุงระบบ',
  },
  {
    name: 'ปัญหาและแนวทางแก้ไข',
    description: 'ปัญหาที่พบจากการเบิกจ่าย ข้อผิดพลาดจากการส่งข้อมูล แนวทางแก้ไข และคำถามที่พบบ่อย',
  },
]

// Clearly-labeled "(ตัวอย่าง)" example items — never a real announcement —
// so dev/test/e2e environments have real seeded data for duplicate-link
// and search tests, matching the spec's "ข้อมูลตัวอย่างต้องระบุชัดว่า
// 'ตัวอย่าง'" rule. `topic` just needs to name any seeded Topic — these
// fixtures aren't about the topic taxonomy itself.
const EXAMPLE_LINKS = [
  {
    url: 'https://www.dft.go.th',
    title: 'กรมการค้าต่างประเทศ (ตัวอย่าง)',
    topic: 'ข่าวสารและประกาศกองทุน',
    agency: 'dft.go.th',
  },
  {
    url: 'https://www.customs.go.th',
    title: 'กรมศุลกากร (ตัวอย่าง)',
    topic: 'เงื่อนไขและกระบวนการเคลม',
    agency: 'customs.go.th',
  },
  {
    url: 'https://www.macmap.org',
    title: 'Market Access Map ค้นภาษีและมาตรการนำเข้าปลายทาง (ตัวอย่าง)',
    topic: 'รหัสมาตรฐานและข้อมูลอ้างอิง',
    agency: 'macmap.org',
  },
  {
    url: 'https://example.com/kb-2569-0148',
    title: 'หลักเกณฑ์ขอหนังสือรับรองถิ่นกำเนิดสินค้าทางอิเล็กทรอนิกส์ (ตัวอย่าง)',
    topic: 'ข่าวสารและประกาศกองทุน',
    agency: 'ประกาศตัวอย่าง',
  },
]

const prisma = new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })

export async function runSeed(client: PrismaClient = prisma) {
  for (const { name, description } of TOPICS) {
    // update: {} on purpose — a reseed must never clobber a description a
    // user has since edited in Settings; it only fills it in on first create.
    await client.topic.upsert({ where: { name }, update: {}, create: { name, description } })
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
