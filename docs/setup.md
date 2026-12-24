# วิธีติดตั้งและรันระบบ (ระยะที่ 1-2)

## เตรียมค่าตั้งต้น

```bash
cp .env.example .env
```

เปิดไฟล์ `.env` แล้วแก้อย่างน้อยค่าต่อไปนี้ก่อนใช้งานจริง (ค่าเริ่มต้นใน `.env.example` ใช้ได้สำหรับพัฒนาในเครื่องเท่านั้น):

- `NEXTAUTH_SECRET` — สุ่มค่าใหม่ (เช่น `openssl rand -base64 32`)
- `AGENCY_NAME` — ชื่อหน่วยงานที่จะแสดงในระบบ
- `ADMIN_EMAIL`, `ADMIN_SEED_PASSWORD` — บัญชีผู้ดูแลที่จะถูกสร้างตอน seed ฐานข้อมูล
- `FILE_SIGNING_SECRET` — สุ่มค่าใหม่เช่นกัน ใช้เซ็นลิงก์ดาวน์โหลดไฟล์ชั่วคราว (ถ้าใครก็ตามรู้ค่านี้จะปลอมลิงก์ดาวน์โหลดไฟล์ใดก็ได้ จึงต้องสุ่มใหม่ ไม่ใช้ค่าเริ่มต้น)
- `STORAGE_DRIVER` — `local` (ค่าเริ่มต้น) เก็บไฟล์ที่อัปโหลดไว้ในดิสก์ของเครื่องที่รัน ใต้ `STORAGE_LOCAL_DIR` เหมาะสำหรับพัฒนา/ทดสอบ หรือกรณีที่ยังไม่มี S3/MinIO ให้ใช้งาน (ตอนที่เขียนระยะนี้ MinIO ไม่สามารถดึงอิมเมจมารันฟรีได้อีกต่อไป) ตั้งเป็น `s3` พร้อมกรอก `S3_ENDPOINT`/`S3_ACCESS_KEY`/`S3_SECRET_KEY`/`S3_BUCKET` เมื่อต้องการใช้ของจริงใน production — ไม่ต้องแก้โค้ดส่วนอื่นเลย
- `AI_DRIVER` — `fake` (ค่าเริ่มต้น) ตอบกลับด้วยผลวิเคราะห์ตัวอย่างโดยไม่เรียก API จริง ปลอดภัยสำหรับพัฒนา/ทดสอบแม้ไม่มีคีย์จริง ตั้งเป็น `anthropic` พร้อมกรอก `ANTHROPIC_API_KEY` จริงเมื่อต้องการให้ Claude วิเคราะห์เอกสารจริง — `ANTHROPIC_MODEL` ใช้ชื่อรุ่นใดก็ได้ที่บัญชีนั้นมีสิทธิ์เข้าถึง

## รันด้วย Docker Compose

```bash
docker compose up -d
npx prisma migrate deploy
npx prisma db seed
```

คำสั่ง `prisma db seed` จะสร้างหัวข้อ (topics) ทั้ง 6 หัวข้อ และบัญชีผู้ดูแลเริ่มต้นจาก `ADMIN_EMAIL`/`ADMIN_SEED_PASSWORD` ใน `.env` — รันซ้ำได้โดยไม่ซ้ำข้อมูล (idempotent)

เข้าสู่ระบบด้วยอีเมลและรหัสผ่านที่ตั้งไว้ใน `ADMIN_EMAIL`/`ADMIN_SEED_PASSWORD`

## พัฒนาในเครื่อง (ไม่ build Docker image ของแอป)

ใช้ Postgres และ MinIO จาก Docker Compose แต่รันตัวแอปตรงด้วย `next dev`:

```bash
docker compose up -d db minio
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

## รันเทสต์

```bash
npm test         # unit + integration (ต้องมี Postgres จาก docker compose up -d db ก่อน)
npm run test:e2e # end-to-end (ต้องมี Postgres + seed ก่อน; จะ build และรันแอปเองผ่าน playwright.config.ts)
```

## วิเคราะห์ด้วย AI (ระยะที่ 3)

ค่าเริ่มต้น `AI_DRIVER=fake` ใช้สำหรับพัฒนาและทดสอบ — ไม่เรียก API จริง ตอบกลับด้วยผลวิเคราะห์ตัวอย่างที่คงที่ (deterministic) จึงรันเทสต์ซ้ำได้โดยไม่มีค่าใช้จ่ายและไม่ต้องมีคีย์จริง ตั้งเป็น `AI_DRIVER=anthropic` พร้อมกรอก `ANTHROPIC_API_KEY` จริงเมื่อต้องการให้ Claude วิเคราะห์เอกสารจริงใน production

เนื้อหาเอกสารที่สกัดได้และคำตอบดิบจาก AI จะไม่ถูกบันทึกลง log หรือ audit log เด็ดขาด (ดู global constraint ในแผนระยะที่ 3) — หากต้องการ diagnose ความล้มเหลว ให้ดูได้แค่ itemId และข้อความ error เท่านั้น
