# คลังความรู้ส่งออก — ระยะที่ 1: โครงโปรเจ็ค ฐานข้อมูล ระบบเข้าสู่ระบบ และเมนู — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the Next.js/Prisma/Postgres foundation — full database schema, credentials-based login with role-based access, the left-nav app shell matching the supplied design, and route protection on every page — so phases 2–5 can build features on top without further schema or auth changes.

**Architecture:** Single Next.js 15 (App Router, TypeScript) app. Two route groups: `(auth)` for the public-less login page, `(app)` for everything behind a session (sidebar shell + 5 placeholder routes matching the design). NextAuth (Credentials provider, JWT session embedding `role`) backs auth; `middleware.ts` enforces "every path requires a session" at the edge, and the `(app)` layout re-checks server-side as defense in depth. Prisma models the entire data model from the spec now (even though only `User`, `Topic`, `AuditLog` are used this phase) so later phases add queries, not migrations.

**Tech Stack:** Next.js 15 + TypeScript + Tailwind CSS 3, PostgreSQL + Prisma, next-auth v4 (Credentials, JWT strategy), bcryptjs, zod, Vitest + Testing Library (unit), Playwright (e2e), Docker Compose (postgres, minio, app, caddy), npm.

**Spec:** `docs/superpowers/specs/2026-12-22-know-export.md` (full project spec + confirmed decisions). Design reference: `design/Main.dc.html`, `Add.dc.html`, `Review.dc.html`, `Publish.dc.html`, `History.dc.html`.

## Global Constraints

- UI ทั้งหมดเป็นภาษาไทย; วันที่แสดงเป็น พ.ศ., ฐานข้อมูลเก็บเป็น ค.ศ. (UTC `DateTime`).
- ต้องเข้าสู่ระบบทุกหน้า ไม่มีหน้าสาธารณะ — บังคับที่ `middleware.ts` ทุก path ยกเว้น `/login` และ `/api/auth/*`.
- `reg_no` รูปแบบ `KB-{พ.ศ.}-{เลข 4 หลัก}` รันใหม่ทุกปี พ.ศ. ห้ามซ้ำแม้บันทึกพร้อมกัน — บังคับด้วย `@unique` ระดับ DB ตั้งแต่ระยะนี้ (ตัวสร้างเลขจริงอยู่ระยะที่ 2).
- ปุ่มสูงอย่างน้อย 44px, คอนทราสต์อย่างน้อย 4.5:1, ใช้คีย์บอร์ดได้ — สืบทอดจาก design tokens ที่กำหนดในระยะนี้.
- ฟอนต์ Anuphan; สีหลัก `#2446E8`, ข้อความ `#101828`, ข้อความรอง `#4B5768`, พื้นหลัง `#F3F5F9`; การ์ดมุมโค้ง 24px, ปุ่ม/ช่องกรอกมุมโค้ง 14px.
- เมนูด้านซ้ายพร้อมไอคอน; ที่ความกว้าง <700px เมนูย้ายขึ้นด้านบน (ใช้ breakpoint เดียวกับดีไซน์).
- ห้ามบันทึกคีย์หรือเนื้อหาเอกสารลง log — ครอบคลุมรหัสผ่าน/โทเคนในระยะนี้ด้วย.
- `audit_logs` เพิ่มได้อย่างเดียว (insert-only) — ไม่มีการ update/delete ผ่านโค้ดแอป.
- เตรียม env vars สำหรับ S3/MinIO และ Claude API ไว้ใน `.env.example` แม้ยังไม่ใช้งานจริงในระยะนี้.
- วิธีเข้าสู่ระบบที่ยืนยันแล้ว: อีเมล+รหัสผ่าน จัดการบัญชีเองในระบบ, ผู้ดูแลสร้างบัญชีให้ (ไม่มีสมัครเอง).
- ชื่อหน่วยงานที่แสดงใน UI มาจาก env var `AGENCY_NAME` (ค่าเริ่มต้นเป็นชื่อตัวอย่าง).

## Review Focus

- เข้าสู่ระบบด้วยอีเมลที่ไม่มีในระบบ กับรหัสผ่านผิดของอีเมลที่มีจริง ต้องขึ้นข้อความเดียวกันทุกประการ (ป้องกัน enumeration) — ครอบคลุมใน Task 4 และ Task 6.
- เข้าหน้าที่ซ่อนอยู่ลึก เช่น `/review/123` หรือ `/publish/999` โดยไม่ล็อกอิน ต้องถูกเด้งไป `/login` เหมือน `/` ทุกเส้นทาง ไม่ใช่แค่เส้นทางที่อยู่ในเมนู — ครอบคลุมใน Task 5 และ Task 9.
- แปลง ค.ศ. ↔ พ.ศ. ข้ามปีช่วงปลายปี/ต้นปีตามเวลาไทย (เช่น 31 ธ.ค. 23:00 UTC+7 ของปีหนึ่ง กับ 1 ม.ค. 02:00 UTC+7 ของปีถัดไป) ต้องได้ปี พ.ศ. ที่ถูกต้อง ไม่ใช่คำนวณจากเวลา UTC ตรงๆ — ครอบคลุมใน Task 3.
- ห้ามบันทึกรหัสผ่าน/โทเคนลง `audit_logs` แม้ตัวเรียกจะส่งมาปนในข้อมูลอื่น — ครอบคลุมใน Task 8.
- สองรายการพยายามจองเลข `reg_no` เดียวกันพร้อมกัน ต้องมีแถวหนึ่งถูกปฏิเสธที่ระดับฐานข้อมูล ไม่ใช่หวังพึ่ง logic ฝั่งแอปอย่างเดียว — ครอบคลุมใน Task 2.

---

### Task 1: Repo housekeeping + Next.js scaffold + design tokens

**Files:**
- Move: `Main.dc.html`, `Add.dc.html`, `Review.dc.html`, `Publish.dc.html`, `History.dc.html`, `canvas.json`, `README.md`, `_runtime/` → `design/` (same names, new folder)
- Create: Next.js app at repo root via `create-next-app` (App Router, TS, Tailwind, ESLint, `src/` dir, alias `@/*`)
- Create: `tailwind.config.ts`
- Create: `src/app/globals.css`
- Create: `src/app/layout.tsx`
- Create: `tests/unit/tailwind-tokens.test.ts`
- Modify: `package.json` (add deps listed in Tech Stack)

**Interfaces:**
- Produces: Tailwind theme tokens consumed by every later component — `colors.primary` (`#2446E8`), `colors.ink` (`#101828`), `colors.inkMuted` (`#4B5768`), `colors.surface` (`#F3F5F9`), `borderRadius.card` (`24px`), `borderRadius.control` (`14px`).

- [ ] **Step 1: Initialize git and commit the design export as received**

Run: `git init && git add -A && git commit -m "chore: import design export as received"`

- [ ] **Step 2: Move the design export files into `design/`**

Run (git-tracked move): `git mv Main.dc.html Add.dc.html Review.dc.html Publish.dc.html History.dc.html canvas.json README.md _runtime design/` then commit: `git commit -m "chore: move design export under design/"`.

- [ ] **Step 3: Scaffold the Next.js app in place**

Run: `npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --no-git` (repo is already a git repo; flag avoids a nested re-init). If the CLI refuses on a non-empty directory, pass `--force`.

- [ ] **Step 4: Install the rest of the stack**

Run: `npm i next-auth@^4 bcryptjs zod @prisma/client` and `npm i -D prisma vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @playwright/test`.

- [ ] **Step 5: Write the failing token test**

```ts
// tests/unit/tailwind-tokens.test.ts
import config from '../../tailwind.config'

test('design tokens match the spec', () => {
  const theme = (config as any).theme.extend
  expect(theme.colors.primary).toBe('#2446E8')
  expect(theme.colors.ink).toBe('#101828')
  expect(theme.colors.inkMuted).toBe('#4B5768')
  expect(theme.colors.surface).toBe('#F3F5F9')
  expect(theme.borderRadius.card).toBe('24px')
  expect(theme.borderRadius.control).toBe('14px')
})
```

- [ ] **Step 6: Run the test, confirm it fails**

Run: `npx vitest run tests/unit/tailwind-tokens.test.ts`
Expected: FAIL (`theme.colors.primary` is `undefined`, default `tailwind.config.ts` has no `extend.colors`).

- [ ] **Step 7: Add the tokens to `tailwind.config.ts`**

Extend `theme.extend.colors` and `theme.extend.borderRadius` with exactly the six values above. One line: fold in the Anuphan font family here too (`fontFamily.sans = ['Anuphan', 'Tahoma', 'sans-serif']`) since `globals.css` needs the same stack.

- [ ] **Step 8: Run the test, confirm it passes**

Run: `npx vitest run tests/unit/tailwind-tokens.test.ts`
Expected: PASS

- [ ] **Step 9: Wire the font and base background in `globals.css` / `layout.tsx`**

`src/app/layout.tsx`: `<html lang="th">`, `next/font/google` Anuphan (weights 400/500/600/700) applied to `<body>`. `globals.css`: `body { background: #F3F5F9 }` (matches every `.dc.html` file's `body{margin:0;background:#F3F5F9}`).

- [ ] **Step 10: Verify the app builds**

Run: `npm run build`
Expected: build succeeds with no type errors.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js app with design tokens"
```

---

### Task 2: Prisma schema, Docker Compose, seed topics

**Files:**
- Create: `prisma/schema.prisma`
- Create: `prisma/seed.ts`
- Create: `docker-compose.yml`
- Create: `Dockerfile`
- Create: `.env.example`
- Test: `tests/integration/schema.test.ts`

**Interfaces:**
- Produces: Prisma Client models `User`, `Topic`, `Item`, `RegNoCounter`, `FileAsset`, `Summary`, `SummaryPoint`, `Media`, `AuditLog` and enums `Role` (`STAFF`, `REVIEWER`, `ADMIN`), `ItemType` (`LINK`, `PDF`, `WORD`, `EXCEL`), `ItemStatus` (`PENDING_ANALYSIS`, `PENDING_REVIEW`, `REVIEWED`, `PUBLISHED`, `LINK_SAVED`), `MediaKind` (`CARD`, `QA`, `LINE`, `FACEBOOK`) — every later phase imports these from `@prisma/client`, no renames.
- Produces: `prisma/seed.ts` exports `TOPIC_NAMES: string[]` (the 6 names from the spec) for Task 4's admin-seed step to import.

- [ ] **Step 1: Write `prisma/schema.prisma`**

Postgres datasource; models exactly as named in Interfaces, fields per the spec's "ข้อมูลหลัก" section:
- `User { id, name, email @unique, passwordHash, role, createdAt, updatedAt }`
- `Topic { id, name @unique }`
- `RegNoCounter { year Int @id, seq Int @default(0) }` (one row per พ.ศ. year; Task-2-in-Phase-2 will increment this inside a transaction)
- `Item { id, regNo String @unique, type, title, url String?, agency String?, topicId, announcedAt DateTime?, effectiveFrom DateTime?, effectiveTo DateTime?, replacesItemId String? @unique, status, createdById, createdAt }` with a self-relation `replaces`/`replacedBy` on `replacesItemId`
- `FileAsset { id, itemId, storageKey, filename, mime, size Int, sha256, extractedText String?, createdAt }`
- `Summary { id, itemId, shortText, notFound String[], model, createdAt }`
- `SummaryPoint { id, summaryId, heading, text, clauseRef, sourceQuote, verifiedById String?, verifiedAt DateTime? }`
- `Media { id, itemId, kind, content, clauseRefs String[], publishedById String?, publishedAt DateTime? }`
- `AuditLog { id, userId, action, itemId String?, detail Json?, createdAt @default(now()) }`

- [ ] **Step 2: Write `docker-compose.yml`**

Services: `db` (postgres:16, volume, healthcheck `pg_isready`), `minio` (minio/minio, console port, volume), `app` (build from `Dockerfile`, `depends_on: [db, minio]`, env from `.env`), `caddy` (caddy:2, reverse-proxies to `app`, `Caddyfile` reads `${DOMAIN}` from env so dev can leave it as `localhost` and a later deploy only changes the env var — this is what keeps the deployment target undecided-but-portable).

- [ ] **Step 3: Write `Dockerfile`** (multi-stage: `deps` → `build` → `runner`, Next.js standalone output).

- [ ] **Step 4: Write `.env.example`**

`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `AGENCY_NAME`, `ADMIN_EMAIL`, `ADMIN_SEED_PASSWORD`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `DOMAIN` (the last four unused until later phases but present now per the global constraint).

- [ ] **Step 5: Write `prisma/seed.ts` with the failing expectation in mind**

```ts
export const TOPIC_NAMES = ['ถิ่นกำเนิดสินค้า', 'พิธีการศุลกากร', 'มาตรการคู่ค้า', 'ใบอนุญาตส่งออก', 'สิทธิ FTA', 'ตลาดและกิจกรรม']

async function main() {
  for (const name of TOPIC_NAMES) {
    await prisma.topic.upsert({ where: { name }, update: {}, create: { name } })
  }
}
```

- [ ] **Step 6: Write the failing integration test**

```ts
// tests/integration/schema.test.ts
test('topics seed is idempotent and has 6 rows', async () => {
  await runSeed(); await runSeed()
  expect(await prisma.topic.count()).toBe(6)
})

test('reg_no is unique at the database level', async () => {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.create({ data: { name: 't', email: 't@x.com', passwordHash: 'x', role: 'STAFF' } })
  const base = { type: 'LINK' as const, title: 't', topicId: topic.id, status: 'LINK_SAVED' as const, createdById: user.id }
  await prisma.item.create({ data: { ...base, regNo: 'KB-2569-0001' } })
  await expect(prisma.item.create({ data: { ...base, regNo: 'KB-2569-0001' } })).rejects.toThrow()
})
```

- [ ] **Step 7: Start the database and run the test, confirm it fails**

Run: `docker compose up -d db` then `npx prisma migrate dev --name init` then `npx vitest run tests/integration/schema.test.ts`
Expected: FAIL (no schema/client generated yet, or seed not implemented) before Steps 1–5 are in place; after writing them, this step just confirms the harness runs.

- [ ] **Step 8: Run the test, confirm it passes**

Run: `npx vitest run tests/integration/schema.test.ts`
Expected: PASS — the second assertion passes because Postgres rejects the duplicate `regNo` on the `@unique` constraint, not because of application code.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add Prisma schema, Docker Compose, and topic seed"
```

---

### Task 3: Buddhist date utilities

**Files:**
- Create: `src/lib/buddhist-date.ts`
- Test: `tests/unit/buddhist-date.test.ts`

**Interfaces:**
- Produces: `toBuddhistYear(date: Date): number`, `formatThaiDate(date: Date): string` (e.g. `"22 ธ.ค. 2569"`), `formatThaiTime(date: Date): string` (e.g. `"09:14"`) — all computed in the `Asia/Bangkok` timezone regardless of server timezone. Later phases (history list, item tables) import these three and nothing else.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/buddhist-date.test.ts
import { toBuddhistYear, formatThaiDate, formatThaiTime } from '@/lib/buddhist-date'

test('converts CE to BE', () => {
  expect(toBuddhistYear(new Date('2026-12-22T12:00:00Z'))).toBe(2569)
})

test('formats a date with Thai abbreviated month and BE year', () => {
  expect(formatThaiDate(new Date('2026-12-22T12:00:00Z'))).toBe('22 ธ.ค. 2569')
})

test('crosses the year boundary using Bangkok time, not UTC', () => {
  // 2026-12-31T20:00:00Z is 2027-01-01T03:00 in Asia/Bangkok (UTC+7)
  expect(formatThaiDate(new Date('2026-12-31T20:00:00Z'))).toBe('1 ม.ค. 2570')
})

test('formats time as HH:mm in Bangkok time', () => {
  expect(formatThaiTime(new Date('2026-12-22T02:14:00Z'))).toBe('09:14')
})
```

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/buddhist-date.test.ts`
Expected: FAIL (`@/lib/buddhist-date` does not exist yet).

- [ ] **Step 3: Implement `src/lib/buddhist-date.ts`**

Use `Intl.DateTimeFormat('th-TH-u-ca-gregory', { timeZone: 'Asia/Bangkok', ... })` to read year/month/day/hour/minute in Bangkok local time (never `date.getUTCFullYear()` or the server's local timezone), add 543 for the year, and map month number to the design's abbreviations (`ม.ค., ก.พ., มี.ค., เม.ย., พ.ค., มิ.ย., ก.ค., ส.ค., ก.ย., ต.ค., พ.ย., ธ.ค.`).

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/buddhist-date.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add Buddhist-calendar date formatting utilities"
```

---

### Task 4: Auth — NextAuth credentials provider + admin seed user

**Files:**
- Create: `src/lib/auth.ts`
- Create: `src/app/api/auth/[...nextauth]/route.ts`
- Create: `src/types/next-auth.d.ts`
- Modify: `prisma/seed.ts` (add admin user upsert)
- Test: `tests/unit/auth-authorize.test.ts`

**Interfaces:**
- Consumes: `prisma` client (Task 2), `Role` enum (Task 2).
- Produces: `authorizeCredentials(prisma: PrismaClient, email: string, password: string): Promise<{id: string, name: string, email: string, role: Role} | null>` — exported separately from the NextAuth config so it is unit-testable without hitting NextAuth's HTTP layer. `authOptions.session.strategy = 'jwt'`; `jwt`/`session` callbacks copy `id` and `role` onto the token/session. Module augmentation adds `role: Role` and `id: string` to `Session['user']`, `User`, and `JWT`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/auth-authorize.test.ts
test('correct credentials return the user with role', async () => {
  const prisma = fakePrisma({ email: 'a@x.com', passwordHash: await bcrypt.hash('secret', 10), role: 'STAFF' })
  const user = await authorizeCredentials(prisma, 'a@x.com', 'secret')
  expect(user).toMatchObject({ email: 'a@x.com', role: 'STAFF' })
})

test('wrong password and unknown email return the identical null result', async () => {
  const prisma = fakePrisma({ email: 'a@x.com', passwordHash: await bcrypt.hash('secret', 10), role: 'STAFF' })
  expect(await authorizeCredentials(prisma, 'a@x.com', 'nope')).toBeNull()
  expect(await authorizeCredentials(prisma, 'nobody@x.com', 'nope')).toBeNull()
})

test('never throws or logs the raw password', async () => {
  const logSpy = vi.spyOn(console, 'error')
  const prisma = fakePrisma(null)
  await authorizeCredentials(prisma, 'nobody@x.com', 'super-secret-password')
  for (const call of logSpy.mock.calls.flat()) expect(String(call)).not.toContain('super-secret-password')
})
```

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/auth-authorize.test.ts`
Expected: FAIL (`src/lib/auth.ts` does not exist).

- [ ] **Step 3: Implement `src/lib/auth.ts`**

`authorizeCredentials` looks up the user by email, returns `null` immediately (same code path, no early return with a different message) if not found OR if `bcrypt.compare` fails. `authOptions` wraps it in a `CredentialsProvider.authorize`. No `console.log`/`console.error` of `credentials.password` anywhere in this file.

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/auth-authorize.test.ts`
Expected: PASS

- [ ] **Step 5: Wire the route handler and type augmentation**

`src/app/api/auth/[...nextauth]/route.ts`: `const handler = NextAuth(authOptions); export { handler as GET, handler as POST }`. `src/types/next-auth.d.ts`: module augmentation per Interfaces.

- [ ] **Step 6: Add the admin seed user to `prisma/seed.ts`**

```ts
await prisma.user.upsert({
  where: { email: process.env.ADMIN_EMAIL! },
  update: {},
  create: { name: 'ผู้ดูแลระบบ', email: process.env.ADMIN_EMAIL!, passwordHash: await bcrypt.hash(process.env.ADMIN_SEED_PASSWORD!, 10), role: 'ADMIN' },
})
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add NextAuth credentials login and admin seed user"
```

---

### Task 5: Route protection middleware + RBAC helper

**Files:**
- Create: `src/middleware.ts`
- Create: `src/lib/rbac.ts`
- Test: `tests/unit/rbac.test.ts`
- Test: `tests/unit/middleware-matcher.test.ts`

**Interfaces:**
- Consumes: `Role` enum (Task 2).
- Produces: `canAccess(role: Role, allowed: Role[]): boolean` (ADMIN always `true`); `isProtectedPath(pathname: string): boolean` — the actual include/exclude decision, called from inside `middleware()` so it is tested directly rather than through Next.js's matcher-glob compiler. `config.matcher` stays broad (it only exists to skip true static assets for performance) and is not itself where the login/api/auth exclusion lives.

- [ ] **Step 1: Write the failing RBAC test**

```ts
// tests/unit/rbac.test.ts
test('admin can access anything', () => {
  expect(canAccess('ADMIN', ['STAFF'])).toBe(true)
})
test('staff cannot access a reviewer-only action', () => {
  expect(canAccess('STAFF', ['REVIEWER', 'ADMIN'])).toBe(false)
})
test('reviewer matches when explicitly allowed', () => {
  expect(canAccess('REVIEWER', ['REVIEWER', 'ADMIN'])).toBe(true)
})
```

- [ ] **Step 2: Write the failing path-protection test**

```ts
// tests/unit/middleware-matcher.test.ts
import { isProtectedPath } from '@/middleware'

test('protects deep dynamic routes, not just top-level links', () => {
  expect(isProtectedPath('/review/123')).toBe(true)
  expect(isProtectedPath('/publish/999')).toBe(true)
  expect(isProtectedPath('/add')).toBe(true)
  expect(isProtectedPath('/history')).toBe(true)
  expect(isProtectedPath('/')).toBe(true)
})
test('excludes login and NextAuth API routes only', () => {
  expect(isProtectedPath('/login')).toBe(false)
  expect(isProtectedPath('/api/auth/signin')).toBe(false)
  expect(isProtectedPath('/loginless')).toBe(true) // prefix match must not over-exclude
})
```

- [ ] **Step 3: Run both tests, confirm they fail**

Run: `npx vitest run tests/unit/rbac.test.ts tests/unit/middleware-matcher.test.ts`
Expected: FAIL (`src/lib/rbac.ts` and the `isProtectedPath` export don't exist yet).

- [ ] **Step 4: Implement `src/lib/rbac.ts`**

`canAccess = (role, allowed) => role === 'ADMIN' || allowed.includes(role)`.

- [ ] **Step 5: Implement `src/middleware.ts`**

`export const isProtectedPath = (pathname: string) => pathname !== '/login' && !pathname.startsWith('/login/') && !pathname.startsWith('/api/auth')`; `export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }` (performance-only exclusion); the middleware function returns `NextResponse.next()` immediately when `!isProtectedPath(pathname)`, otherwise reads the NextAuth JWT via `getToken` and redirects to `/login` (preserving the original path as a `callbackUrl` query param) when absent.

- [ ] **Step 6: Run both tests, confirm they pass**

Run: `npx vitest run tests/unit/rbac.test.ts tests/unit/middleware-matcher.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: protect every route behind auth and add RBAC helper"
```

---

### Task 6: Login page

**Files:**
- Create: `src/app/(auth)/layout.tsx`
- Create: `src/app/(auth)/login/page.tsx`
- Create: `src/components/Logo.tsx`
- Test: `tests/unit/login-form.test.tsx`

**Interfaces:**
- Consumes: `Logo` component takes no props (renders the mark + "คลังความรู้ส่งออก" wordmark from `design/Main.dc.html`'s sidebar SVG, plus `AGENCY_NAME` from env as a subtitle).
- Produces: nothing further tasks depend on (leaf UI).

- [ ] **Step 1: Write the failing test**

```tsx
// tests/unit/login-form.test.tsx
test('shows the identical generic error for wrong password and unknown email', async () => {
  vi.mocked(signIn).mockResolvedValueOnce({ error: 'CredentialsSignin', ok: false, status: 401, url: null })
  render(<LoginPage />)
  await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
  await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'wrong')
  await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
})

test('submit is disabled until both fields are filled', () => {
  render(<LoginPage />)
  expect(screen.getByRole('button', { name: 'เข้าสู่ระบบ' })).toBeDisabled()
})
```

- [ ] **Step 2: Run test, confirm it fails**

Run: `npx vitest run tests/unit/login-form.test.tsx`
Expected: FAIL (`src/app/(auth)/login/page.tsx` does not exist).

- [ ] **Step 3: Implement `src/components/Logo.tsx` and the `(auth)` layout**

Centered card on `#F3F5F9` background, no sidebar, reusing the exact inline SVG from `design/Main.dc.html` lines 27–28 for the mark.

- [ ] **Step 4: Implement `src/app/(auth)/login/page.tsx`**

Client component; `email`/`password` controlled inputs (44px+ min-height, 14px radius, matching Task 1 tokens); submit button `disabled` until both are non-empty; calls `signIn('credentials', { redirect: false, email, password })`; on any `result.error`, show the single Thai string `"อีเมลหรือรหัสผ่านไม่ถูกต้อง"` in a `role="alert"` element regardless of which failure NextAuth reports; on success, `router.push(callbackUrl ?? '/')`.

- [ ] **Step 5: Run test, confirm it passes**

Run: `npx vitest run tests/unit/login-form.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add login page"
```

---

### Task 7: App shell (sidebar) + 5 protected placeholder routes

**Files:**
- Create: `src/components/Sidebar.tsx`
- Create: `src/app/(app)/layout.tsx`
- Create: `src/app/(app)/page.tsx`
- Create: `src/app/(app)/add/page.tsx`
- Create: `src/app/(app)/review/[id]/page.tsx`
- Create: `src/app/(app)/publish/[id]/page.tsx`
- Create: `src/app/(app)/history/page.tsx`
- Test: `tests/unit/sidebar.test.tsx`

**Interfaces:**
- Consumes: `Logo` (Task 6).
- Produces: `Sidebar({ activePath }: { activePath: string })` — later phases that add their own headers inside these pages render *inside* the `(app)` layout's `children` slot and don't touch `Sidebar` itself.

- [ ] **Step 1: Write the failing test**

```tsx
// tests/unit/sidebar.test.tsx
test.each([
  ['/', 'คลังข้อมูล'],
  ['/add', 'เพิ่มข้อมูล'],
  ['/review/123', 'ตรวจสรุป'],
  ['/publish/999', 'สื่อประชาสัมพันธ์'],
  ['/history', 'ประวัติ'],
])('marks %s active on the %s link', (path, label) => {
  render(<Sidebar activePath={path} />)
  expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page')
})
```

- [ ] **Step 2: Run test, confirm it fails**

Run: `npx vitest run tests/unit/sidebar.test.tsx`
Expected: FAIL (`src/components/Sidebar.tsx` does not exist).

- [ ] **Step 3: Implement `src/components/Sidebar.tsx`**

Five links (`/`, `/add`, `/review`, `/publish`, `/history`) with the exact icons/labels/colors from `design/Main.dc.html` lines 30–36; active link matches when `activePath === href` or (`/review`, `/publish`) when `activePath.startsWith(href + '/')`; `<nav aria-label="เมนูหลัก">`; responsive rule from the design's `.pad`/aside breakpoint at 700px (sidebar becomes a top bar).

- [ ] **Step 4: Run test, confirm it passes**

Run: `npx vitest run tests/unit/sidebar.test.tsx`
Expected: PASS

- [ ] **Step 5: Implement `src/app/(app)/layout.tsx` and the 5 placeholder pages**

Layout: `getServerSession(authOptions)`; redirect to `/login` if absent (belt-and-suspenders alongside Task 5's middleware); render `<Sidebar activePath={...} />` (path read via `headers()`/`usePathname` as appropriate for a server layout) + `{children}`. Each page: a server component rendering its Thai title (`คลังข้อมูล`, `เพิ่มข้อมูล`, `ตรวจสรุป`, `สื่อประชาสัมพันธ์`, `ประวัติ`) and the line `จะพัฒนาในระยะถัดไป`.

- [ ] **Step 6: Run `npm run build`, confirm it succeeds**

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add app shell with sidebar and placeholder routes"
```

---

### Task 8: Audit log helper with secret redaction

**Files:**
- Create: `src/lib/audit.ts`
- Modify: `src/lib/auth.ts` (call `recordAudit` from an `events.signIn` callback)
- Test: `tests/unit/audit.test.ts`

**Interfaces:**
- Consumes: `prisma` (Task 2).
- Produces: `recordAudit(input: { userId: string, action: string, itemId?: string, detail?: Record<string, unknown> }): Promise<void>` — every later phase that logs an action (upload, review, publish) calls exactly this function; no update/delete helper is exported alongside it.

- [ ] **Step 1: Write the failing test**

```ts
// tests/unit/audit.test.ts
test('redacts password/token/secret-like keys before insert', async () => {
  const create = vi.fn()
  await recordAudit({ userId: 'u1', action: 'login', detail: { password: 'hunter2', note: 'ok', apiToken: 'abc' } }, { auditLog: { create } } as any)
  const written = create.mock.calls[0][0].data
  expect(JSON.stringify(written.detail)).not.toContain('hunter2')
  expect(JSON.stringify(written.detail)).not.toContain('abc')
  expect(written.detail.note).toBe('ok')
})
```

- [ ] **Step 2: Run test, confirm it fails**

Run: `npx vitest run tests/unit/audit.test.ts`
Expected: FAIL (`src/lib/audit.ts` does not exist).

- [ ] **Step 3: Implement `src/lib/audit.ts`**

Before calling `prisma.auditLog.create`, walk `detail` and replace the value of any key matching `/password|token|secret|key$/i` with `'[redacted]'`.

- [ ] **Step 4: Run test, confirm it passes**

Run: `npx vitest run tests/unit/audit.test.ts`
Expected: PASS

- [ ] **Step 5: Wire it into `authOptions.events.signIn`**

`events: { signIn: ({ user }) => recordAudit({ userId: user.id, action: 'เข้าสู่ระบบ' }) }` in `src/lib/auth.ts`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add insert-only audit log with secret redaction"
```

---

### Task 9: End-to-end smoke test + setup docs

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/auth-flow.spec.ts`
- Create: `docs/setup.md`
- Modify: `docker-compose.yml` (finalize `app` healthcheck/`depends_on`)

**Interfaces:**
- Consumes: everything from Tasks 1–8. This task adds no exports — it is the phase's acceptance test.

- [ ] **Step 1: Write the failing e2e test**

```ts
// tests/e2e/auth-flow.spec.ts
test('unauthenticated visits to any protected path redirect to /login', async ({ page }) => {
  await page.goto('/review/999')
  await expect(page).toHaveURL(/\/login/)
})

test('logging in with the seeded admin reaches the shell', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('อีเมล').fill(process.env.ADMIN_EMAIL!)
  await page.getByLabel('รหัสผ่าน').fill(process.env.ADMIN_SEED_PASSWORD!)
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await expect(page.getByRole('heading', { name: 'คลังข้อมูล' })).toBeVisible()
})
```

- [ ] **Step 2: Configure Playwright and run the full stack**

`playwright.config.ts`: `webServer` block runs `npm run build && npm run start` against a `baseURL` pointing at the dev server, `DATABASE_URL` pointing at the `docker compose` Postgres with migrations + seed already applied.

Run: `docker compose up -d db minio && npx prisma migrate deploy && npx prisma db seed && npx playwright test`
Expected: FAIL first (page doesn't exist until Tasks 6–7 land — if this task runs after them, confirm it fails only if you temporarily stub a route to check the harness, otherwise skip straight to Step 3).

- [ ] **Step 3: Run the e2e suite, confirm both tests pass**

Run: `npx playwright test`
Expected: PASS

- [ ] **Step 4: Write `docs/setup.md`**

Steps to run the whole stack from a clean checkout: `cp .env.example .env` (fill in secrets), `docker compose up -d`, `npx prisma migrate deploy`, `npx prisma db seed`, default admin login (from `.env`'s `ADMIN_EMAIL`/`ADMIN_SEED_PASSWORD`), how to run `npm run dev` for local work against the composed Postgres/MinIO.

- [ ] **Step 5: Finalize `docker-compose.yml`**

`app` service: `depends_on: { db: { condition: service_healthy }, minio: { condition: service_healthy } }`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "test: add auth e2e smoke test and setup docs"
```
