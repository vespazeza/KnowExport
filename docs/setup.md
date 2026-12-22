# วิธีติดตั้งและรันระบบ (ระยะที่ 1)

## เตรียมค่าตั้งต้น

```bash
cp .env.example .env
```

เปิดไฟล์ `.env` แล้วแก้อย่างน้อยค่าต่อไปนี้ก่อนใช้งานจริง (ค่าเริ่มต้นใน `.env.example` ใช้ได้สำหรับพัฒนาในเครื่องเท่านั้น):

- `NEXTAUTH_SECRET` — สุ่มค่าใหม่ (เช่น `openssl rand -base64 32`)
- `AGENCY_NAME` — ชื่อหน่วยงานที่จะแสดงในระบบ
- `ADMIN_EMAIL`, `ADMIN_SEED_PASSWORD` — บัญชีผู้ดูแลที่จะถูกสร้างตอน seed ฐานข้อมูล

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
