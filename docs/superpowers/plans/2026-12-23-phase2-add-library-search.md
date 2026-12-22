# คลังความรู้ส่งออก — ระยะที่ 2: เพิ่มข้อมูล คลังข้อมูล และการค้นหา — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/add` and `/` real — paste/validate links, upload files with content-verified type checking, generate collision-free `reg_no`s, store files behind a storage abstraction (local disk in dev, S3-compatible in prod), fetch a pasted link's page title with SSRF protection, and let staff search/filter the library by title, agency, reg_no, topic, type and status.

**Architecture:** A small domain layer (`src/lib/items.ts`, `src/lib/reg-no.ts`) sits between the UI and Prisma, reusable from both Server Components and Next.js Server Actions. File bytes never touch the database — they go through an `ObjectStorage` interface (`src/lib/storage/`) with a `local` driver (dev, since MinIO's image is no longer pullable without a paid account on this machine) and an `s3` driver (prod, same interface, untested live here but unit-tested against a mocked AWS SDK client). Server Actions on `/add` handle both links and files in one submission, sharing one set of metadata fields (topic/agency/date/replaces) across every item created from that submission, matching the design.

**Tech Stack:** Next.js Server Actions (not a separate REST layer), `file-type` for content-based MIME sniffing, Node's built-in `fetch`/`dns`/`net` for SSRF-safe link fetching, `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` for the S3 driver, Prisma (existing), Vitest + Playwright (existing).

**Spec:** `docs/superpowers/specs/2026-12-22-know-export.md`. Design reference: `design/Main.dc.html`, `design/Add.dc.html`. Builds on `docs/superpowers/plans/2026-12-22-phase1-scaffold-db-auth-nav.md`'s schema, auth, and app shell — no new migrations beyond what this plan's Task 4 adds.

## Global Constraints

- วันที่แสดงเป็น พ.ศ. (ใช้ `formatThaiDate`/`toBuddhistYear` จากระยะที่ 1), เก็บฐานข้อมูลเป็น ค.ศ.
- `reg_no` รูปแบบ `KB-{พ.ศ. ปัจจุบัน}-{เลข 4 หลัก}` รันใหม่ทุกปี พ.ศ. ห้ามซ้ำแม้บันทึกพร้อมกัน — DB `@unique` (ระยะที่ 1) คือ safety net สุดท้าย, การ generate เองต้องปลอดภัยจาก race ด้วย.
- ไฟล์รับเฉพาะ `.pdf .doc .docx .xls .xlsx` ไม่เกิน 50 MB ต่อไฟล์ — ตรวจชนิดไฟล์จาก **เนื้อหาจริง** ไม่ใช่นามสกุล/MIME ที่เบราว์เซอร์ส่งมา.
- เปิดไฟล์ผ่านลิงก์ชั่วคราวที่ตรวจสิทธิ์แล้วเท่านั้น (ไม่มี public URL ตรงไปที่ไฟล์).
- ถ้าดึงชื่อหน้าเว็บจากลิงก์ ต้องบล็อกที่อยู่เครือข่ายภายใน (loopback/private/link-local, IPv4 และ IPv6) — รวมถึงตรวจทุก hop ถ้ามี redirect ไม่ใช่แค่ hostname แรก.
- ลิงก์ซ้ำ **แจ้งเตือน** ผู้ใช้ ไม่ใช่ปฏิเสธการบันทึก (spec: "ลิงก์ซ้ำถูกแจ้งเตือน").
- สถานะไฟล์เริ่มต้นเสมอที่ "รอวิเคราะห์" (`PENDING_ANALYSIS`) ไม่ว่าจะกดปุ่มไหน — ทั้งสองปุ่ม ("บันทึกอย่างเดียว" / "บันทึกและวิเคราะห์ไฟล์") บันทึกเหมือนกันในระยะนี้ เพราะยังไม่มี background worker (ระยะที่ 3) ให้ "วิเคราะห์" จริง; ส่วนต่างของสองปุ่ม (เช่น นำทางไปหน้าที่ต่างกัน) ค่อยทำในระยะที่ 3. สถานะลิงก์เสมอ `LINK_SAVED`.
- ฟิลด์ หัวข้อ/หน่วยงาน/วันที่ประกาศ/แทนฉบับเดิม ใช้ร่วมกันทั้งชุดที่ส่ง (ทุกลิงก์+ไฟล์ในการบันทึกครั้งเดียวกันได้ค่าเดียวกัน) ตามดีไซน์ — ไม่มีฟิลด์แยกต่อรายการ.
- ทุกการบันทึก/อัปโหลดเรียก `recordAudit` (ระยะที่ 1) — ห้ามบันทึกเนื้อหาเอกสารหรือคีย์ลง log.
- ทุกตาราง/รายการมีสถานะ กำลังโหลด, ไม่มีข้อมูล, และเกิดข้อผิดพลาด.
- ข้อมูลตัวอย่างต้องระบุชัดว่า "ตัวอย่าง" ห้ามแต่งให้ดูเหมือนประกาศจริง.

## Review Focus

- สองคำขอสร้างรายการพร้อมกันในปี พ.ศ. เดียวกัน ต้องไม่ได้ `reg_no` ซ้ำกัน — ระดับแอปต้องปลอดภัยจาก race เอง ไม่ใช่หวังพึ่ง DB unique constraint เป็นด่านเดียว (เพราะถ้าพึ่ง constraint อย่างเดียว ผู้ใช้คนหนึ่งจะได้ error แทนที่จะได้เลขถัดไป).
- ลิงก์ที่ hostname แรก resolve เป็น public แต่ **redirect ไปที่อยู่ภายใน** (เช่น 127.0.0.1, 169.254.169.254, 192.168.x.x) ต้องถูกบล็อกก่อนอ่าน response ใด ๆ จาก hop ภายในนั้น.
- ไฟล์ที่เปลี่ยนนามสกุลหลอก (เช่น ไฟล์ปฏิบัติการจริงแต่ตั้งชื่อ `.pdf`) ต้องถูกปฏิเสธด้วยการตรวจเนื้อหาจริง ไม่ใช่เชื่อนามสกุลหรือ `Content-Type` ที่เบราว์เซอร์ส่งมา.
- ค้นคำภาษาไทยที่อยู่กลางคำ/กลางประโยค (ไม่ใช่คำที่แยกด้วยช่องว่าง) ต้องเจอ — การค้นต้องเป็น substring ไม่ใช่ตัด token.
- ส่งฟอร์มเพิ่มข้อมูลโดยไม่มีทั้งลิงก์และไฟล์เลย ต้องถูกปฏิเสธที่ฝั่งเซิร์ฟเวอร์ (ปุ่มฝั่ง client ปิดได้ไม่พอ เพราะ Server Action เรียกตรงได้).

---

### Task 1: Object storage abstraction (local disk + S3 drivers)

**Files:**
- Create: `src/lib/storage/types.ts`
- Create: `src/lib/storage/local.ts`
- Create: `src/lib/storage/s3.ts`
- Create: `src/lib/storage/index.ts`
- Test: `tests/unit/storage-local.test.ts`
- Test: `tests/unit/storage-s3.test.ts`
- Modify: `.env.example`, `.env` (add `STORAGE_DRIVER=local`, `STORAGE_LOCAL_DIR=./.data/storage`)
- Modify: `.gitignore` (ignore `.data/`)

**Interfaces:**
- Produces: `interface ObjectStorage { putObject(key: string, body: Buffer, contentType: string): Promise<void>; getObject(key: string): Promise<Buffer>; getSignedUrl(key: string, expiresInSeconds: number): Promise<string> }` and `getStorage(): ObjectStorage` (factory reading `STORAGE_DRIVER`). Every later task that touches file bytes imports only `getStorage()`, never a driver class directly.

- [ ] **Step 1: Write the failing local-driver test**

```ts
// tests/unit/storage-local.test.ts
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LocalDiskStorage } from '@/lib/storage/local'

test('round-trips bytes through put/get', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
  const storage = new LocalDiskStorage(dir)
  await storage.putObject('a/b.txt', Buffer.from('hello'), 'text/plain')
  expect((await storage.getObject('a/b.txt')).toString()).toBe('hello')
  expect(readFileSync(join(dir, 'a', 'b.txt'), 'utf8')).toBe('hello')
})

test('a signed URL embeds a verifiable, time-limited token', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
  const storage = new LocalDiskStorage(dir)
  await storage.putObject('a/b.txt', Buffer.from('hello'), 'text/plain')
  const url = await storage.getSignedUrl('a/b.txt', 60)
  expect(url).toMatch(/^\/api\/files\/a\/b\.txt\?exp=\d+&sig=[0-9a-f]+$/)
})
```

- [ ] **Step 2: Run test, confirm it fails**

Run: `npx vitest run tests/unit/storage-local.test.ts`
Expected: FAIL (`@/lib/storage/local` does not exist).

- [ ] **Step 3: Implement `src/lib/storage/types.ts` and `src/lib/storage/local.ts`**

`types.ts` exports the `ObjectStorage` interface above. `local.ts`'s `LocalDiskStorage`: `putObject` writes under `root/key` (creating parent dirs); `getObject` reads it back; `getSignedUrl` builds `/api/files/<key>?exp=<unixSeconds>&sig=<hmac>` where `sig = HMAC-SHA256(FILE_SIGNING_SECRET, key + ':' + exp).hex()` — Task 6's route handler verifies this same HMAC.

- [ ] **Step 4: Run test, confirm it passes**

Run: `npx vitest run tests/unit/storage-local.test.ts`
Expected: PASS

- [ ] **Step 5: Write the failing S3-driver test**

```ts
// tests/unit/storage-s3.test.ts
import { S3Storage } from '@/lib/storage/s3'

test('putObject sends a PutObjectCommand with the right bucket/key/body', async () => {
  const send = vi.fn().mockResolvedValue({})
  const storage = new S3Storage({ send } as any, 'know-export')
  await storage.putObject('a/b.txt', Buffer.from('hi'), 'text/plain')
  const cmd = send.mock.calls[0][0]
  expect(cmd.input).toMatchObject({ Bucket: 'know-export', Key: 'a/b.txt', ContentType: 'text/plain' })
})

test('getSignedUrl returns a presigned GET URL', async () => {
  const storage = new S3Storage({ send: vi.fn() } as any, 'know-export')
  const url = await storage.getSignedUrl('a/b.txt', 60)
  expect(typeof url).toBe('string')
})
```

- [ ] **Step 6: Run test, confirm it fails**

Run: `npx vitest run tests/unit/storage-s3.test.ts`
Expected: FAIL (`@/lib/storage/s3` does not exist).

- [ ] **Step 7: Implement `src/lib/storage/s3.ts`**

`npm i @aws-sdk/client-s3 @aws-sdk/s3-request-presigner`. `S3Storage` takes an injected `S3Client` (so Step 5's test needs no network) and a bucket name; `putObject` → `PutObjectCommand`; `getObject` → `GetObjectCommand` + read the body stream to a `Buffer`; `getSignedUrl` → `getSignedUrl(client, new GetObjectCommand(...), { expiresIn })` from `@aws-sdk/s3-request-presigner`.

- [ ] **Step 8: Run test, confirm it passes**

Run: `npx vitest run tests/unit/storage-s3.test.ts`
Expected: PASS

- [ ] **Step 9: Implement `src/lib/storage/index.ts`**

`getStorage()`: if `process.env.STORAGE_DRIVER === 's3'`, construct `S3Storage` from `S3_ENDPOINT`/`S3_ACCESS_KEY`/`S3_SECRET_KEY`/`S3_BUCKET`; otherwise (default) `new LocalDiskStorage(process.env.STORAGE_LOCAL_DIR ?? './.data/storage')`.

- [ ] **Step 10: Wire env and gitignore**

Add `STORAGE_DRIVER=local` and `STORAGE_LOCAL_DIR=./.data/storage` to `.env.example` and `.env`. Add `FILE_SIGNING_SECRET` (random value) to both. Add `.data/` to `.gitignore`.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: add object storage abstraction (local disk dev driver, S3 driver)"
```

---

### Task 2: File content-type validation

**Files:**
- Create: `src/lib/file-validation.ts`
- Test: `tests/unit/file-validation.test.ts`

**Interfaces:**
- Produces: `detectFileType(buffer: Buffer): Promise<{ itemType: ItemType; mime: string } | null>` — returns `null` when the content doesn't match any accepted type, regardless of filename/extension. Task 5/7 call this on every uploaded buffer before creating a `FileAsset`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/file-validation.test.ts
import { readFileSync } from 'node:fs'
import { detectFileType } from '@/lib/file-validation'

test('detects a real PDF by magic bytes', async () => {
  const pdf = Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj', 'binary')
  expect(await detectFileType(pdf)).toMatchObject({ itemType: 'PDF', mime: 'application/pdf' })
})

test('rejects a file whose content does not match any accepted type, regardless of claimed extension', async () => {
  const fakePdf = Buffer.from('MZ\x90\x00\x03\x00\x00\x00') // PE/EXE header, not a real PDF
  expect(await detectFileType(fakePdf)).toBeNull()
})

test('rejects an empty buffer', async () => {
  expect(await detectFileType(Buffer.alloc(0))).toBeNull()
})
```

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/file-validation.test.ts`
Expected: FAIL (`@/lib/file-validation` does not exist).

- [ ] **Step 3: Implement `src/lib/file-validation.ts`**

`npm i file-type`. Use `fileTypeFromBuffer` (from `file-type`) to get the real `{ext, mime}`; map its result through an allow-list: `application/pdf` → `PDF`; `application/vnd.openxmlformats-officedocument.wordprocessingml.document` → `WORD`; `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` → `EXCEL`. Legacy `.doc`/`.xls` (OLE/CFB format) share one magic-byte signature (`file-type` reports `application/x-cfb`) — disambiguate by sniffing the OLE compound-file's internal stream names (or, if that proves unreliable in practice, fall back to trusting the extension *only* for this one legacy-format case and document why in a comment) — everything else returns `null` for anything not on the allow-list.

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/file-validation.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: validate uploaded file type from real content, not extension"
```

---

### Task 3: SSRF-safe link fetching and title extraction

**Files:**
- Create: `src/lib/url-safety.ts`
- Create: `src/lib/link-metadata.ts`
- Test: `tests/unit/url-safety.test.ts`
- Test: `tests/unit/link-metadata.test.ts`

**Interfaces:**
- Produces: `assertPublicHost(hostname: string): Promise<void>` (resolves DNS, throws `UnsafeUrlError` if any resolved address is loopback/private/link-local/unique-local, IPv4 or IPv6); `fetchLinkTitle(url: string): Promise<string | null>` (returns `null` on any failure — never throws to its caller). Task 5/7 call `fetchLinkTitle` when saving a link; nothing else needs `assertPublicHost` directly, but it's exported and unit-tested on its own because it's the actual security boundary.

- [ ] **Step 1: Write the failing `url-safety` tests**

```ts
// tests/unit/url-safety.test.ts
import { assertPublicHost, UnsafeUrlError } from '@/lib/url-safety'

test.each(['127.0.0.1', 'localhost', '10.1.2.3', '172.16.0.5', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1'])(
  'rejects %s as an internal address',
  async (host) => {
    await expect(assertPublicHost(host)).rejects.toThrow(UnsafeUrlError)
  }
)

test('allows a public address', async () => {
  await expect(assertPublicHost('93.184.216.34')).resolves.toBeUndefined() // example.com's IP, passed directly — no DNS needed for this case
})
```

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/url-safety.test.ts`
Expected: FAIL (`@/lib/url-safety` does not exist).

- [ ] **Step 3: Implement `src/lib/url-safety.ts`**

If `hostname` is already a literal IP (`net.isIP`), check it directly; otherwise `dns.promises.lookup(hostname, { all: true })` and check **every** returned address. Reject if any address is: IPv4 loopback (`127.0.0.0/8`), private (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local (`169.254.0.0/16`), or IPv6 loopback (`::1`), unique-local (`fc00::/7`), or link-local (`fe80::/10`). Also reject the literal string `localhost` before DNS lookup (some resolvers short-circuit it). Export `UnsafeUrlError extends Error`.

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/url-safety.test.ts`
Expected: PASS

- [ ] **Step 5: Write the failing `link-metadata` tests**

```ts
// tests/unit/link-metadata.test.ts
import { fetchLinkTitle } from '@/lib/link-metadata'

test('extracts the <title> from a successful response', async () => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    redirected: false,
    url: 'https://example.com/',
    text: () => Promise.resolve('<html><head><title>ตัวอย่างชื่อหน้า</title></head></html>'),
  })
  expect(await fetchLinkTitle('https://example.com')).toBe('ตัวอย่างชื่อหน้า')
})

test('returns null, never throws, when the target resolves to an internal address', async () => {
  await expect(fetchLinkTitle('http://127.0.0.1/admin')).resolves.toBeNull()
})

test('returns null when fetch itself fails', async () => {
  global.fetch = vi.fn().mockRejectedValue(new Error('network error'))
  expect(await fetchLinkTitle('https://example.com')).toBeNull()
})

test('returns null when a public-looking URL redirects to an internal address', async () => {
  // First hop: example.com (public) responds with a redirect to a private target.
  // If the implementation ever lets the platform `fetch` auto-follow redirects,
  // or only re-checks the *final* URL's hostname, this test is the one that catches it.
  global.fetch = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 302, redirected: false, url: 'https://example.com/', headers: new Headers({ Location: 'http://169.254.169.254/latest/meta-data/' }) })
  expect(await fetchLinkTitle('https://example.com/redirect-me')).toBeNull()
})
```

- [ ] **Step 6: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/link-metadata.test.ts`
Expected: FAIL (`@/lib/link-metadata` does not exist).

- [ ] **Step 7: Implement `src/lib/link-metadata.ts`**

`fetchLinkTitle`: parse the URL, reject non-`http(s)` schemes, call `assertPublicHost(url.hostname)`, then `fetch(url, { redirect: 'manual' })`; on a redirect response (3xx with `Location`), re-resolve the target URL, call `assertPublicHost` again on *its* hostname, and repeat up to 5 hops before giving up — never let the platform `fetch` follow a redirect on its own, since that would skip the per-hop check. Cap the response body read at ~64 KiB (enough for a `<head>`) and extract `<title>…</title>` via a bounded regex, HTML-entity-decoding the handful of named entities that matter (`&amp; &lt; &gt; &quot; &#39;`) plus numeric entities. Wrap the whole thing in try/catch returning `null` on any error — this function's contract is "never throws."

- [ ] **Step 8: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/link-metadata.test.ts`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add SSRF-safe link fetching and title extraction"
```

---

### Task 4: Concurrency-safe reg_no generation

**Files:**
- Create: `src/lib/reg-no.ts`
- Test: `tests/integration/reg-no.test.ts`

**Interfaces:**
- Consumes: `RegNoCounter` model, `toBuddhistYear` (ระยะที่ 1).
- Produces: `generateRegNo(tx: Prisma.TransactionClient): Promise<string>` — must be called from *inside* a transaction the caller already opened (Task 5's `createItem` opens one transaction per item and calls this first), so the counter increment and the `Item` insert that uses the returned string commit atomically together.

- [ ] **Step 1: Write the failing integration test**

```ts
// tests/integration/reg-no.test.ts
import { generateRegNo } from '@/lib/reg-no'

test('produces sequential numbers within a year', async () => {
  const a = await prisma.$transaction((tx) => generateRegNo(tx))
  const b = await prisma.$transaction((tx) => generateRegNo(tx))
  const [, yearA, seqA] = a.split('-')
  const [, yearB, seqB] = b.split('-')
  expect(yearA).toBe(yearB)
  expect(Number(seqB)).toBe(Number(seqA) + 1)
})

test('never produces a duplicate under real concurrency', async () => {
  const results = await Promise.all(
    Array.from({ length: 20 }, () => prisma.$transaction((tx) => generateRegNo(tx)))
  )
  expect(new Set(results).size).toBe(20)
})
```

- [ ] **Step 2: Run test, confirm it fails**

Run: `docker compose up -d db` then `npx vitest run tests/integration/reg-no.test.ts`
Expected: FAIL (`@/lib/reg-no` does not exist).

- [ ] **Step 3: Implement `src/lib/reg-no.ts`**

```ts
export async function generateRegNo(tx: Prisma.TransactionClient): Promise<string> {
  const year = toBuddhistYear(new Date())
  const counter = await tx.regNoCounter.upsert({
    where: { year },
    create: { year, seq: 1 },
    update: { seq: { increment: 1 } },
  })
  return `KB-${year}-${String(counter.seq).padStart(4, '0')}`
}
```

One line on why this is race-safe: Postgres takes a row lock for the duration of an `UPDATE`/`upsert`-on-conflict inside a transaction, so two concurrent transactions calling this serialize on that row — the second one's `upsert` blocks until the first commits or rolls back, then sees the incremented value. No separate advisory lock is needed.

- [ ] **Step 4: Run test, confirm it passes**

Run: `npx vitest run tests/integration/reg-no.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add concurrency-safe reg_no generation"
```

---

### Task 5: Items domain layer (create, duplicate detection, search)

**Files:**
- Create: `src/lib/items.ts`
- Create: `prisma/migrations/<timestamp>_add_search_trigram/migration.sql` (via `prisma db execute` or a schema change — see Step 5)
- Test: `tests/integration/items.test.ts`

**Interfaces:**
- Consumes: `generateRegNo` (Task 4), `Prisma.TransactionClient`.
- Produces:
  - `normalizeUrl(raw: string): string | null` (returns `null` if `raw` isn't a valid absolute `http(s)` URL)
  - `findItemByNormalizedUrl(url: string): Promise<{ id: string; regNo: string } | null>`
  - `createLinkItem(input: { url: string; title: string; topicId: string; agency?: string; announcedAt?: Date; replacesRegNo?: string; createdById: string }): Promise<Item>`
  - `createFileItem(input: { title: string; topicId: string; agency?: string; announcedAt?: Date; replacesRegNo?: string; createdById: string; file: { buffer: Buffer; filename: string; itemType: ItemType; mime: string } }): Promise<Item>`
  - `searchItems(filters: { q?: string; topicId?: string; type?: ItemType; status?: ItemStatus; page?: number }): Promise<{ rows: ItemRow[]; total: number }>`
  - Both create functions throw a typed `InvalidReplacesError` if `replacesRegNo` is given but doesn't resolve to an existing item — Task 7's Server Action maps this to a form error. Task 8 (Library page) imports only `searchItems`.

- [ ] **Step 1: Write the failing duplicate-detection and create tests**

```ts
// tests/integration/items.test.ts (excerpt)
test('normalizeUrl lowercases scheme/host and strips a trailing slash, keeps query/path case', () => {
  expect(normalizeUrl('HTTPS://Example.COM/Path/?x=1')).toBe('https://example.com/Path?x=1')
  expect(normalizeUrl('not a url')).toBeNull()
})

test('finds an existing item by its normalized URL', async () => {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.findFirstOrThrow()
  await createLinkItem({ url: 'https://example.com/a', title: 't', topicId: topic.id, createdById: user.id })
  expect(await findItemByNormalizedUrl('https://EXAMPLE.com/a')).toMatchObject({ regNo: expect.any(String) })
  expect(await findItemByNormalizedUrl('https://example.com/b')).toBeNull()
})

test('createLinkItem rejects a replacesRegNo that does not exist', async () => {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.findFirstOrThrow()
  await expect(
    createLinkItem({ url: 'https://example.com/c', title: 't', topicId: topic.id, createdById: user.id, replacesRegNo: 'KB-0000-9999' })
  ).rejects.toThrow(InvalidReplacesError)
})
```

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/integration/items.test.ts`
Expected: FAIL (`@/lib/items` does not exist).

- [ ] **Step 3: Implement `normalizeUrl`, `findItemByNormalizedUrl`, `createLinkItem`, `createFileItem`**

Each create function: validate `replacesRegNo` first (look it up, throw `InvalidReplacesError` if given and not found), open `prisma.$transaction`, call `generateRegNo(tx)`, then `tx.item.create(...)` with `status: 'LINK_SAVED'` (link) or `status: 'PENDING_ANALYSIS'` (file) — for files, also create the linked `FileAsset` row (`storageKey`, `filename`, `mime`, `size`, `sha256` computed from the buffer) inside the same transaction. Call `recordAudit({ userId: input.createdById, action: link ? 'เก็บเข้าคลัง (ลิงก์)' : 'เก็บเข้าคลัง (ไฟล์)', itemId: item.id })` after the transaction commits.

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/integration/items.test.ts`
Expected: PASS

- [ ] **Step 5: Add a trigram index for substring search, write the failing search test**

```ts
test('finds a Thai substring in the middle of a title, not just at a word boundary', async () => {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.findFirstOrThrow()
  await createLinkItem({ url: 'https://example.com/mid', title: 'หลักเกณฑ์ขอหนังสือรับรองถิ่นกำเนิดสินค้า', topicId: topic.id, createdById: user.id })
  const { rows } = await searchItems({ q: 'รับรองถิ่น' }) // spans a word-internal boundary, not a space
  expect(rows.some((r) => r.title.includes('หลักเกณฑ์'))).toBe(true)
})

test('filters by topic, type, and status independently', async () => {
  const { rows } = await searchItems({ status: 'LINK_SAVED' })
  expect(rows.every((r) => r.status === 'LINK_SAVED')).toBe(true)
})
```

- [ ] **Step 6: Run the search test, confirm it fails**

Run: `npx vitest run tests/integration/items.test.ts -t "Thai substring"`
Expected: FAIL (`searchItems` not implemented yet; or, once implemented with a plain `ILIKE`, this specific test should already pass since `ILIKE '%...%'` is substring-correct regardless of language — the point of running it here is to catch a regression if a future change swaps in word-tokenized full-text search instead).

- [ ] **Step 7: Implement `searchItems` and the trigram index**

Enable `pg_trgm` and add a GIN trigram index so `ILIKE '%term%'` stays fast as the table grows (correctness comes from `ILIKE` itself, the index is purely for query speed): add to `prisma/schema.prisma`'s `Item` model block a raw-SQL migration step, since Prisma's schema DSL has no first-class trigram-index syntax — after `npx prisma migrate dev --name add_search_trigram --create-only`, hand-edit the generated empty `migration.sql` to:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "Item_title_trgm_idx" ON "Item" USING GIN (title gin_trgm_ops);
CREATE INDEX "Item_agency_trgm_idx" ON "Item" USING GIN (agency gin_trgm_ops);
```

then `npx prisma migrate dev` to apply it. `searchItems`: builds a `Prisma.ItemWhereInput` combining `OR: [{title: {contains: q, mode: 'insensitive'}}, {agency: {contains: q, mode: 'insensitive'}}, {regNo: {contains: q, mode: 'insensitive'}}]` when `q` is given, `AND`-ed with `topicId`/`type`/`status` equality filters when given; paginate (`take`/`skip` from `page`), `include: { topic: true }`, order by `createdAt desc`; return `{ rows, total: await tx.item.count(sameWhere) }`.

- [ ] **Step 8: Run all of `tests/integration/items.test.ts`, confirm everything passes**

Run: `npx vitest run tests/integration/items.test.ts`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add items domain layer with duplicate detection and trigram search"
```

---

### Task 6: Signed, permission-checked file download route

**Files:**
- Create: `src/app/api/files/[...key]/route.ts`
- Test: `tests/unit/files-route.test.ts`

**Interfaces:**
- Consumes: `getStorage()` (Task 1), the HMAC scheme `LocalDiskStorage.getSignedUrl` already produces.
- Produces: nothing further tasks import — this route is the spec's "ลิงก์ชั่วคราวที่ตรวจสิทธิ์แล้ว" (temporary, permission-checked link) itself.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/files-route.test.ts
test('rejects a request with no session, even with a valid signature', async () => {
  // mock getServerSession to return null
  const res = await GET(new Request('http://x/api/files/a/b.txt?exp=9999999999&sig=' + validSig('a/b.txt', 9999999999)))
  expect(res.status).toBe(401)
})

test('rejects an expired signature', async () => {
  const expired = Math.floor(Date.now() / 1000) - 10
  const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${expired}&sig=${validSig('a/b.txt', expired)}`))
  expect(res.status).toBe(403)
})

test('rejects a tampered signature', async () => {
  const exp = Math.floor(Date.now() / 1000) + 60
  const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${exp}&sig=deadbeef`))
  expect(res.status).toBe(403)
})

test('serves the file when the session is valid and the signature checks out', async () => {
  // mock getServerSession to return a session, storage.getObject to return a known Buffer
  const exp = Math.floor(Date.now() / 1000) + 60
  const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${exp}&sig=${validSig('a/b.txt', exp)}`))
  expect(res.status).toBe(200)
})
```

(`validSig` in the test file computes the same HMAC Task 1 Step 3 defined, to build a request the route must accept.)

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/files-route.test.ts`
Expected: FAIL (the route file does not exist).

- [ ] **Step 3: Implement the route handler**

`GET`: `await getServerSession(authOptions)` → 401 if absent (defense in depth; middleware from ระยะที่ 1 already blocks unauthenticated requests to everything outside `/login`/`/api/auth`, so this is the second check, not the only one). Recompute `HMAC-SHA256(FILE_SIGNING_SECRET, key + ':' + exp)` and timing-safe-compare (`crypto.timingSafeEqual`) against `sig` → 403 on mismatch. Check `exp > now` → 403 if expired. On success, `getStorage().getObject(key)` and return it with the right `Content-Type` (store the original upload's mime alongside the signed URL call, or re-derive via `detectFileType` on read — simplest: Task 5 already stored `mime` on `FileAsset`, so the caller who generates the link can pass it; for this route, look up the `FileAsset` by `storageKey === key` to get `mime` and `filename` for `Content-Disposition`).

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/files-route.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add signed, session-checked file download route"
```

---

### Task 7: Add screen (links + files, real submission)

**Files:**
- Create: `src/app/(app)/add/actions.ts`
- Modify: `src/app/(app)/add/page.tsx`
- Test: `tests/unit/add-actions.test.ts`

**Interfaces:**
- Consumes: `normalizeUrl`, `findItemByNormalizedUrl`, `createLinkItem`, `createFileItem`, `InvalidReplacesError` (Task 5); `detectFileType` (Task 2); `fetchLinkTitle` (Task 3); `getStorage` (Task 1).
- Produces: `checkLinks(rawLines: string): Promise<{ host: string; ok: boolean; note: string }[]>` (one entry per non-blank line, format+duplicate feedback for the UI, mirrors the design's inline list) and `submitAdd(formData: FormData): Promise<{ ok: true; createdCount: number } | { ok: false; error: string }>`. Nothing later imports these directly; this is the leaf UI's own server actions.

- [ ] **Step 1: Write the failing tests for `checkLinks` and the empty-submission guard**

```ts
// tests/unit/add-actions.test.ts
test('checkLinks reports an invalid line and a valid new line', async () => {
  const results = await checkLinks('not a url\nhttps://example.com/new-page')
  expect(results[0]).toMatchObject({ ok: false })
  expect(results[1]).toMatchObject({ ok: true, host: 'example.com/new-page' })
})

test('checkLinks flags a URL already in the archive, without rejecting it', async () => {
  // seed one item at https://example.com/existing first
  const results = await checkLinks('https://example.com/existing')
  expect(results[0]).toMatchObject({ ok: true, note: expect.stringContaining('มีในคลังแล้ว') })
})

test('submitAdd rejects a submission with neither a link nor a file', async () => {
  const fd = new FormData()
  fd.set('topicId', 'some-topic-id')
  const result = await submitAdd(fd)
  expect(result).toMatchObject({ ok: false })
})
```

- [ ] **Step 2: Run tests, confirm they fail**

Run: `npx vitest run tests/unit/add-actions.test.ts`
Expected: FAIL (`src/app/(app)/add/actions.ts` does not exist).

- [ ] **Step 3: Implement `checkLinks` and `submitAdd`**

`checkLinks`: split lines, trim, drop blanks; for each, `normalizeUrl` → if `null`, `{ok: false, note: 'ลิงก์ไม่ถูกต้อง'}`; else `findItemByNormalizedUrl` → if found, `{ok: true, note: 'มีในคลังแล้ว ' + found.regNo}`; else `{ok: true, note: 'ลิงก์ใหม่'}`. `submitAdd`: read `getServerSession` for `createdById`; parse shared fields (`topicId`, `agency`, `announcedAt`, `replacesRegNo`) and the `links` textarea value and any `files` entries from the `FormData`; if both are empty after validation, return `{ok: false, error: '...'}` **before** touching the database (this is the Review Focus item — enforce it here, not just by disabling the submit button); for each valid link call `createLinkItem` (title from `await fetchLinkTitle(url)` falling back to the normalized URL itself if `null`); for each file, read its bytes, `detectFileType` (reject the whole submission with a clear error if any file fails), compute `sha256`, `getStorage().putObject(key, buffer, mime)`, then `createFileItem`. On success, `revalidatePath('/')` and return `{ok: true, createdCount}`.

- [ ] **Step 4: Run tests, confirm they pass**

Run: `npx vitest run tests/unit/add-actions.test.ts`
Expected: PASS

- [ ] **Step 5: Rewrite `src/app/(app)/add/page.tsx`**

Client component matching `design/Add.dc.html`'s layout exactly (textarea for links with a live `checkLinks` call on blur/debounced input rendering the found-list below it; drag-drop file zone with the same accept list and client-side extension pre-filter *in addition to* the server's content check, not instead of it; the four shared fields; both submit buttons calling `submitAdd` with a `FormData` built from the form, via `useActionState`/`startTransition`). On success, `router.push('/')`; on `{ok:false}`, show `result.error` in a `role="alert"` element (same pattern as the login page).

- [ ] **Step 6: Configure the Server Action body size limit for multipart uploads**

The spec caps each file at 50 MB and a submission can include several files — find Next.js 16's current config key for this (likely `experimental.serverActions.bodySizeLimit` or a promoted stable equivalent; check `next --help`/the installed Next version's own type definitions under `node_modules/next` rather than guessing) and set it generously (e.g. `'200mb'`) in `next.config.ts`. Ledger whichever key actually worked.

- [ ] **Step 7: Run the full suite and `npm run build`, confirm both are clean**

Run: `npm test && npm run build`
Expected: PASS / clean build.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: wire up the Add screen to real link/file submission"
```

---

### Task 8: Library screen (real search, filters, task cards)

**Files:**
- Modify: `src/app/(app)/page.tsx`
- Create: `src/components/LibraryView.tsx`
- Test: `tests/unit/library-view.test.ts`

**Interfaces:**
- Consumes: `searchItems` (Task 5).
- Produces: nothing further tasks import — leaf UI.

- [ ] **Step 1: Write the failing test for the filter-building helper**

```ts
// tests/unit/library-view.test.ts
import { buildFilters } from '@/components/LibraryView'

test('builds a filters object only from non-empty fields', () => {
  expect(buildFilters({ q: '', topicId: 't1', type: '', status: '' })).toEqual({ topicId: 't1' })
  expect(buildFilters({ q: 'คำค้น', topicId: '', type: 'PDF', status: '' })).toEqual({ q: 'คำค้น', type: 'PDF' })
})
```

- [ ] **Step 2: Run test, confirm it fails**

Run: `npx vitest run tests/unit/library-view.test.ts`
Expected: FAIL (`buildFilters` / the module does not exist).

- [ ] **Step 3: Implement `src/components/LibraryView.tsx`**

Export `buildFilters` as a small pure function (empty-string fields omitted from the returned object) alongside the default client component. The component matches `design/Main.dc.html`: search box, topic pill filter, kind segmented control, status select, results table with the same columns/empty-state copy — but backed by a Server Action call to `searchItems(buildFilters(state))` (debounced on text input, immediate on pill/select change) instead of the mock's in-memory array.

- [ ] **Step 4: Run test, confirm it passes**

Run: `npx vitest run tests/unit/library-view.test.ts`
Expected: PASS

- [ ] **Step 5: Rewrite `src/app/(app)/page.tsx`**

Server Component: fetch the three task-card queries (`PENDING_REVIEW` count + most recent, `PENDING_ANALYSIS` count + most recent, latest `Media` — the last one will simply be empty/absent until ระยะที่ 4 exists, render its card only when a row is found) and the topic list, pass as initial props into `<LibraryView />`.

- [ ] **Step 6: Run the full suite and `npm run build`, confirm both are clean**

Run: `npm test && npm run build`
Expected: PASS / clean build.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: wire up the Library screen to real search and filters"
```

---

### Task 9: End-to-end coverage, example seed data, docs

**Files:**
- Modify: `tests/e2e/auth-flow.spec.ts` or create `tests/e2e/add-library.spec.ts`
- Modify: `prisma/seed.ts` (a handful of clearly-labeled example items, per the spec's "ต้องระบุชัดว่า 'ตัวอย่าง'" rule)
- Modify: `docs/setup.md`

**Interfaces:**
- Consumes: everything from Tasks 1–8. Acceptance test for the phase.

- [ ] **Step 1: Write the failing e2e tests**

```ts
// tests/e2e/add-library.spec.ts
test('uploading a PDF, a Word doc, and an Excel file each creates a searchable item', async ({ page }) => {
  await loginAsAdmin(page) // helper added here or reused from auth-flow.spec.ts
  await page.goto('/add')
  await page.setInputFiles('input[type=file]', ['tests/e2e/fixtures/example.pdf', 'tests/e2e/fixtures/example.docx', 'tests/e2e/fixtures/example.xlsx'])
  await page.getByRole('button', { name: 'บันทึกและวิเคราะห์ไฟล์' }).click()
  await expect(page).toHaveURL('/')
  // each uploaded item's auto-derived title (its filename) should now be visible in the table
})

test('pasting an already-saved link is flagged, not rejected', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/add')
  await page.getByLabel('วางลิงก์').fill('https://www.dft.go.th') // seeded as an existing example item
  await expect(page.getByText('มีในคลังแล้ว')).toBeVisible()
})

test('a Thai substring search finds a mid-word match', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/')
  await page.getByPlaceholder('ชื่อเรื่อง หน่วยงาน หรือเลขทะเบียน').fill('รับรองถิ่น')
  await expect(page.getByText('หลักเกณฑ์', { exact: false })).toBeVisible()
})
```

Add three tiny fixture files (`tests/e2e/fixtures/example.pdf/.docx/.xlsx`) — minimal valid files of each type (a few KB), clearly placeholder content.

- [ ] **Step 2: Run tests, confirm they fail (before seed data exists) then pass**

Run: `docker compose up -d db && npx prisma migrate deploy && npx prisma db seed && npx playwright test tests/e2e/add-library.spec.ts`
Expected: FAIL first if the seed/fixtures aren't in place yet; PASS once Steps 3–4 are done.

- [ ] **Step 3: Add labeled example items to `prisma/seed.ts`**

A handful of `LINK_SAVED` items (reusing the design mock's own example rows — they already say "ประกาศตัวอย่าง" where relevant) so the e2e duplicate-link and search tests have real seeded data to find. Keep `runSeed` idempotent (upsert by `regNo`, not just topics/admin as before).

- [ ] **Step 4: Run the e2e suite, confirm it passes**

Run: `npx playwright test`
Expected: PASS

- [ ] **Step 5: Update `docs/setup.md`**

Note the storage driver choice (`STORAGE_DRIVER=local` for dev, what to set for a real S3/MinIO endpoint in prod) and that `FILE_SIGNING_SECRET` must be set.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "test: add Phase 2 e2e coverage, example seed items, and docs"
```
