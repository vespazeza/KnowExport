# จัดการประเภทข้อมูล (เมนูตั้งค่า) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename "หัวข้อ" to "ประเภทข้อมูล" everywhere it's shown to users, and give ADMIN users a new `/settings` screen (reached from a new "ตั้งค่า" sidebar item) to add, rename, delete, and enable/disable ประเภทข้อมูล entries.

**Architecture:** `Topic` gets a new `active` boolean column. A new `src/app/(app)/settings/actions.ts` holds four Server Actions (create/rename/delete/setActive), each re-checking the session and `role === 'ADMIN'` itself (defense in depth — a Server Action is callable directly, a sidebar link hiding it is not enough). `delete` is blocked at the data layer whenever `Item` rows still reference the topic; `setActive` is the supported way to retire a topic that's already in use. The `/add` picker only lists `active: true` topics; the library's browse/filter view is untouched (it must keep showing historical items under retired topics).

**Tech Stack:** Next.js Server Actions, Prisma (new migration), Vitest (existing patterns in `tests/unit/add-actions.test.ts` and `tests/unit/sidebar.test.tsx`).

**Spec:** No separate spec doc — this is a small change; the design was agreed directly in conversation (recap: rename label, new ADMIN-only `/settings` page, 4 actions, delete blocked when in use with enable/disable as the escape hatch).

## Global Constraints

- Label shown to users is "ประเภทข้อมูล", not "หัวข้อ" — in the Add form, the library's topic filter/column, and anywhere else it's user-facing. Internal identifiers (`Topic` model, `topicId` field/variable names) stay as-is; this is a copy change, not a rename of the data model.
- `/settings` and its four Server Actions are ADMIN-only. Check `session.user.role === 'ADMIN'` in the page (redirect non-admins) **and independently in every action** — the sidebar link is not the security boundary.
- Deleting a ประเภทข้อมูล that still has ≥1 `Item` referencing it must fail with a clear error (never a raw FK/Prisma exception), telling the admin to disable it instead.
- Disabling (`active: false`) a ประเภทข้อมูล must not hide or affect any existing `Item` or the library's browse/filter view — only the `/add` picker's option list.
- Renaming to a name that collides with another ประเภทข้อมูล (unique constraint) must fail with a clear error, not an unhandled exception.
- Every create/rename/delete/toggle calls `recordAudit` (existing insert-only audit log), matching how `/add` already audits every save.

## Review Focus

- Deleting a topic with items attached must be blocked with a clear message, not throw a raw Prisma FK error or silently orphan rows.
- Renaming a topic to a name that already exists must return a clear error, not crash.
- A non-ADMIN session calling the Server Actions directly (not through the UI) must be rejected — the page redirect alone is not enough.
- Disabling a topic must leave it fully visible in the library's existing topic filter/history (only `/add`'s picker excludes it).
- The `/add` picker having zero active topics (admin disabled all of them) must render an empty `<select>`, not crash — `AddForm` already defaults `topics[0]?.id ?? ''`, so this just needs confirming, not new code.

---

### Task 1: `active` column + settings Server Actions

**Files:**
- Modify: `prisma/schema.prisma` (`Topic` model)
- Create: migration via `npx prisma migrate dev --name add_topic_active`
- Create: `src/app/(app)/settings/actions.ts`
- Test: `tests/unit/settings-actions.test.ts`

**Interfaces:**
- Produces: `createTopic(name: string): Promise<{ ok: true; id: string } | { ok: false; error: string }>`, `renameTopic(id: string, name: string): Promise<{ ok: true } | { ok: false; error: string }>`, `deleteTopic(id: string): Promise<{ ok: true } | { ok: false; error: string }>`, `setTopicActive(id: string, active: boolean): Promise<{ ok: true } | { ok: false; error: string }>` — all from `@/app/(app)/settings/actions`, all `'use server'`.

- [ ] **Step 1: Add `active` to the `Topic` model**

In `prisma/schema.prisma`, add `active Boolean @default(true)` to `model Topic`.

- [ ] **Step 2: Generate and apply the migration**

Run: `npx prisma migrate dev --name add_topic_active`
Expected: a new folder under `prisma/migrations/` and the command exits 0.

- [ ] **Step 3: Write the failing tests for the four actions**

```ts
// tests/unit/settings-actions.test.ts — @vitest-environment node, mocks
// next-auth + next/cache the same way tests/unit/add-actions.test.ts does
test('rejects a non-ADMIN session', async () => {
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'x', role: 'STAFF' } } as any)
  const result = await createTopic('ทดสอบ')
  expect(result).toMatchObject({ ok: false })
})

test('creates a topic that defaults to active', async () => {
  const result = await createTopic('ประกันสังคม')
  expect(result.ok).toBe(true)
  const topic = await prisma.topic.findUniqueOrThrow({ where: { name: 'ประกันสังคม' } })
  expect(topic.active).toBe(true)
})

test('rejects renaming to a name that already exists', async () => {
  const a = await prisma.topic.create({ data: { name: 'เอ' } })
  await prisma.topic.create({ data: { name: 'บี' } })
  const result = await renameTopic(a.id, 'บี')
  expect(result).toMatchObject({ ok: false })
})

test('blocks deleting a topic that still has items, with a clear error', async () => {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.findFirstOrThrow()
  await createLinkItem({ url: 'https://example.com/x', title: 't', topicId: topic.id, createdById: user.id })
  const result = await deleteTopic(topic.id)
  expect(result).toMatchObject({ ok: false })
  expect(await prisma.topic.findUnique({ where: { id: topic.id } })).not.toBeNull()
})

test('deletes a topic with no items', async () => {
  const topic = await prisma.topic.create({ data: { name: 'ไม่มีใครใช้' } })
  const result = await deleteTopic(topic.id)
  expect(result).toMatchObject({ ok: true })
  expect(await prisma.topic.findUnique({ where: { id: topic.id } })).toBeNull()
})

test('setTopicActive(false) hides it from active-only queries without touching its items', async () => {
  const topic = await prisma.topic.findFirstOrThrow()
  await setTopicActive(topic.id, false)
  expect((await prisma.topic.findUniqueOrThrow({ where: { id: topic.id } })).active).toBe(false)
})
```

(Set up each test's admin session + seeded DB the same way `tests/unit/add-actions.test.ts`'s `beforeEach` does: `resetDb`, `runSeed`, mock `getServerSession` to an ADMIN user, except the first test which uses a STAFF role.)

- [ ] **Step 4: Run tests to verify they fail**

Run: `npx vitest run tests/unit/settings-actions.test.ts`
Expected: FAIL — module `@/app/(app)/settings/actions` does not exist yet.

- [ ] **Step 5: Implement the four actions in `src/app/(app)/settings/actions.ts`**

Each action starts with the same guard: `const session = await getServerSession(authOptions); if (session?.user?.role !== 'ADMIN') return { ok: false, error: 'ไม่มีสิทธิ์ดำเนินการ' }`. Trim `name` and reject empty. Catch `Prisma.PrismaClientKnownRequestError` with `code === 'P2002'` on create/rename → `{ ok: false, error: 'มีชื่อนี้อยู่แล้ว' }`. `deleteTopic`: `prisma.item.count({ where: { topicId: id } })`; if `> 0` return `{ ok: false, error: 'มีรายการผูกอยู่ ... ปิดการใช้งานแทนได้' }`, else `prisma.topic.delete`. Every successful branch calls `recordAudit({ userId: session.user.id, action: '<ไทยสั้นๆ อธิบายการกระทำ>', detail: { topicId, name } })` then `revalidatePath('/settings')` and `revalidatePath('/add')`.

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx vitest run tests/unit/settings-actions.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations "src/app/(app)/settings/actions.ts" tests/unit/settings-actions.test.ts
git commit -m "feat: add topic active flag and admin-only settings actions"
```

---

### Task 2: `/settings` page, UI, and gated sidebar link

**Files:**
- Create: `src/app/(app)/settings/page.tsx`
- Create: `src/components/SettingsTopics.tsx`
- Modify: `src/components/Sidebar.tsx`, `src/components/SidebarNav.tsx`, `src/app/(app)/layout.tsx`
- Test: `tests/unit/sidebar.test.tsx`, `tests/unit/app-routes.test.ts`

**Interfaces:**
- Consumes: Task 1's four actions from `@/app/(app)/settings/actions`.
- Produces: `Sidebar`/`SidebarNav` both take an added `role?: Role` prop; the "ตั้งค่า" nav item (href `/settings`) renders only when `role === 'ADMIN'`.

- [ ] **Step 1: Write the failing sidebar tests**

```ts
// tests/unit/sidebar.test.tsx — extend the existing test.each table and add:
test('shows the settings link for an ADMIN but not for other roles', () => {
  render(<Sidebar activePath="/" role="ADMIN" />)
  expect(screen.getByRole('link', { name: 'ตั้งค่า' })).toBeInTheDocument()
})

test('hides the settings link for a non-ADMIN role', () => {
  render(<Sidebar activePath="/" role="STAFF" />)
  expect(screen.queryByRole('link', { name: 'ตั้งค่า' })).not.toBeInTheDocument()
})
```

Also add to `tests/unit/app-routes.test.ts`: `expect(existsSync(resolve(appDir, 'settings/page.tsx'))).toBe(true)`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/sidebar.test.tsx tests/unit/app-routes.test.ts`
Expected: FAIL (no `role` prop/link yet, no `settings/page.tsx`)

- [ ] **Step 3: Add the gated nav item**

In `src/components/Sidebar.tsx`: accept `role?: Role` in the props type; keep `NAV_ITEMS` as the fixed items, and after mapping them, conditionally render one more `<a href="/settings">` (same markup pattern, a gear-style icon) only when `role === 'ADMIN'`. In `src/components/SidebarNav.tsx`: accept `role?: Role` and forward it to `<Sidebar role={role} .../>`. In `src/app/(app)/layout.tsx`: pass `role={session.user.role}` to `<SidebarNav .../>`.

- [ ] **Step 4: Build `SettingsTopics` and the `/settings` page**

`src/app/(app)/settings/page.tsx` (server component): `getServerSession`; if `role !== 'ADMIN'`, `redirect('/')`. Fetch topics with item counts the same `groupBy` pattern `src/app/(app)/page.tsx` already uses. Render `<SettingsTopics topics={...} />`.

`src/components/SettingsTopics.tsx` (`'use client'`, modeled on `AddForm.tsx`'s own-state-plus-server-action style): a text input + "เพิ่ม" button calling `createTopic`; each row shows name, item count, an inline rename (click name → input + save, calling `renameTopic`), a toggle button calling `setTopicActive` (label "ปิดการใช้งาน"/"เปิดการใช้งาน"), and a "ลบ" button that's `disabled` with a `title` tooltip when `count > 0`, otherwise calls `deleteTopic` after `confirm(...)`-free client state (no `window.confirm`, since dialogs aren't testable here the same way the rest of this app already avoids them — use the same inline-error pattern `AddForm` uses for failures).

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/unit/sidebar.test.tsx tests/unit/app-routes.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/\(app\)/settings/page.tsx src/components/SettingsTopics.tsx src/components/Sidebar.tsx src/components/SidebarNav.tsx "src/app/(app)/layout.tsx" tests/unit/sidebar.test.tsx tests/unit/app-routes.test.ts
git commit -m "feat: add /settings page for managing ประเภทข้อมูล, gated to ADMIN"
```

---

### Task 3: Rename "หัวข้อ" → "ประเภทข้อมูล" and filter the Add picker to active topics

**Files:**
- Modify: `src/components/AddForm.tsx:378`, `src/app/(app)/add/page.tsx`, `src/app/(app)/add/actions.ts:88`, `src/components/LibraryView.tsx:392,413,535`

**Interfaces:**
- Consumes: nothing new.
- Produces: nothing new (copy + query filter only).

- [ ] **Step 1: Write the failing test for the active-only picker**

Extend `tests/unit/add-actions.test.ts` or add to a new integration check: confirm `src/app/(app)/add/page.tsx`'s query excludes inactive topics. Simplest as an e2e-free unit check: add to `tests/unit/app-routes.test.ts` is the wrong place; instead write it as a focused test in a new `tests/integration/add-page.test.ts`:

```ts
test('the add page only offers active topics', async () => {
  const topic = await prisma.topic.create({ data: { name: 'ปิดอยู่', active: false } })
  const page = await AddPage()
  // AddPage returns <AddForm topics={...}/>; assert the inactive topic's id/name isn't in props.topics
  expect(JSON.stringify(page)).not.toContain(topic.id)
})
```

(If calling the async Server Component directly is awkward in this codebase's test setup, write the equivalent check directly against the query instead — the point being asserted is `where: { active: true }` on the `topic.findMany` call in `src/app/(app)/add/page.tsx`.)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/integration/add-page.test.ts`
Expected: FAIL (query doesn't filter yet)

- [ ] **Step 3: Filter and relabel**

In `src/app/(app)/add/page.tsx`: add `where: { active: true }` to the `prisma.topic.findMany` call. In `src/components/AddForm.tsx:378`: change the `<label>` text from "หัวข้อ" to "ประเภทข้อมูล". In `src/app/(app)/add/actions.ts:88`: change the error string to `'ไม่พบประเภทข้อมูลที่เลือก กรุณาเลือกใหม่'`. In `src/components/LibraryView.tsx`: change the `aria-label="หัวข้อ"` (line 392) to `aria-label="ประเภทข้อมูล"`, `"ทุกหัวข้อ"` (line 413) to `"ทุกประเภทข้อมูล"`, and the table header text (line 535) from `หัวข้อ` to `ประเภทข้อมูล`.

- [ ] **Step 4: Run test to verify it passes, then run the full suite**

Run: `npx vitest run tests/integration/add-page.test.ts`
Expected: PASS
Run: `npx vitest run`
Expected: all tests pass (no leftover assertion anywhere still expects the literal string "หัวข้อ" as visible copy — check `tests/unit/add-form.test.tsx`, `tests/e2e/add-library.spec.ts`, `tests/e2e/*` for any such string and update it too).

- [ ] **Step 5: Commit**

```bash
git add "src/app/(app)/add/page.tsx" "src/app/(app)/add/actions.ts" src/components/AddForm.tsx src/components/LibraryView.tsx tests/integration/add-page.test.ts
git commit -m "feat: rename หัวข้อ to ประเภทข้อมูล and hide disabled ones from the Add picker"
```
