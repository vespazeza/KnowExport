# User Self-Registration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/register` page that creates a `User` row (role `STAFF`), gated to `@gmail.com` emails, then sends the user to `/login`; add a "remember email" checkbox to the login page.

**Architecture:** A `POST /api/auth/register` route handler wraps a small testable domain function (`registerUser` + `registerSchema` in `src/lib/register.ts`), mirroring the existing `authorizeCredentials` split in `src/lib/auth.ts`. The register page is a client component styled like the existing login page. Middleware gets `/register` added to its public allowlist.

**Tech Stack:** Next.js App Router, NextAuth v4 (Credentials), Prisma 7 + PostgreSQL, `bcryptjs`, `zod`, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-user-registration-design.md`

## Global Constraints

- Password hashing: `bcryptjs`, cost factor `10` (matches `prisma/seed.ts`).
- Allowed email domain: `@gmail.com` only (case-insensitive).
- Minimum password length: `8` characters.
- New accounts are always created with `role: 'STAFF'` — never settable from request input.
- `recordAudit` must be called only after the `User` row exists (FK constraint), with `action: 'สมัครสมาชิก'`.
- No plaintext password may ever be written to `localStorage` or any client-visible storage.
- `src/middleware.ts`'s `isProtectedPath` exclusion must use the same exact-prefix style as the existing `/login` exclusion (`pathname !== '/register' && !pathname.startsWith('/register/')`), not a loose `startsWith` that could over-exclude (e.g. `/registerable`).

## Review Focus

- Duplicate email submitted twice quickly / already exists → must return 409 with a clear message, not throw an unhandled Prisma unique-constraint error.
- Email not ending in `@gmail.com` (e.g. `foo@gmail.com.evil.com`, `foo@notgmail.com`) → must be rejected server-side even if client-side check is bypassed (e.g. direct `fetch` to the API).
- Password/confirm-password mismatch → rejected with a field-level error, not a generic 500.
- `role` or other extra fields injected in the POST body (e.g. `{ "role": "ADMIN" }`) → must be ignored; schema strips unknown/unlisted fields by construction (zod object only picks declared keys) and `registerUser` never reads a role from input.
- `localStorage` throwing (private browsing, blocked storage) on the login page → must not crash the form; reads/writes need try/catch.

---

### Task 1: Registration domain logic

**Files:**
- Create: `src/lib/register.ts`
- Test: `tests/unit/register-user.test.ts`

**Interfaces:**
- Produces: `ALLOWED_EMAIL_DOMAIN: string`; `registerSchema: ZodType<{ name: string; email: string; password: string; confirmPassword: string }>`; `registerUser(db: Pick<PrismaClient, 'user'>, input: { name: string; email: string; password: string }): Promise<{ ok: true; userId: string } | { ok: false; error: 'EMAIL_TAKEN' }>`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/register-user.test.ts
import bcrypt from 'bcryptjs'
import { describe, expect, test } from 'vitest'
import { registerSchema, registerUser } from '@/lib/register'

describe('registerSchema', () => {
  test('rejects an email that does not end in @gmail.com', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'a@hotmail.com', password: 'password1', confirmPassword: 'password1',
    })
    expect(result.success).toBe(false)
  })

  test('rejects a password shorter than 8 characters', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'a@gmail.com', password: 'short', confirmPassword: 'short',
    })
    expect(result.success).toBe(false)
  })

  test('rejects mismatched confirmPassword', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password2',
    })
    expect(result.success).toBe(false)
  })

  test('accepts a valid gmail.com registration', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'A@Gmail.com', password: 'password1', confirmPassword: 'password1',
    })
    expect(result.success).toBe(true)
  })
})

function fakePrisma(existing: { email: string } | null) {
  const created: any[] = []
  return {
    db: {
      user: {
        findUnique: async ({ where: { email } }: { where: { email: string } }) =>
          existing && existing.email === email ? existing : null,
        create: async ({ data }: { data: any }) => {
          const user = { id: 'new-user-id', ...data }
          created.push(user)
          return user
        },
      },
    } as any,
    created,
  }
}

describe('registerUser', () => {
  test('creates a STAFF user with a bcrypt-hashed password', async () => {
    const { db, created } = fakePrisma(null)
    const result = await registerUser(db, { name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1' })
    expect(result).toEqual({ ok: true, userId: 'new-user-id' })
    expect(created[0].role).toBe('STAFF')
    expect(created[0].passwordHash).not.toBe('password1')
    expect(await bcrypt.compare('password1', created[0].passwordHash)).toBe(true)
  })

  test('returns EMAIL_TAKEN when the email already exists', async () => {
    const { db } = fakePrisma({ email: 'a@gmail.com' })
    const result = await registerUser(db, { name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1' })
    expect(result).toEqual({ ok: false, error: 'EMAIL_TAKEN' })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/register-user.test.ts`
Expected: FAIL with "Cannot find module '@/lib/register'" (or similar)

- [ ] **Step 3: Implement `src/lib/register.ts`**

Export `ALLOWED_EMAIL_DOMAIN = '@gmail.com'`. Build `registerSchema` with `zod`: `name` (`z.string().trim().min(1)`), `email` (`z.string().trim().toLowerCase().email()` refined to end with `ALLOWED_EMAIL_DOMAIN`), `password` (`z.string().min(8)`), `confirmPassword` (`z.string()`), object-level `.refine` that `password === confirmPassword`. Implement `registerUser`: look up by email via `db.user.findUnique`; if found return `{ ok: false, error: 'EMAIL_TAKEN' }`; otherwise `bcrypt.hash(input.password, 10)`, `db.user.create({ data: { name, email, passwordHash, role: 'STAFF' } })`, return `{ ok: true, userId: user.id }`. Use the same `import bcrypt from 'bcryptjs'` and `PrismaClient` type import style as `src/lib/auth.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/register-user.test.ts`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/register.ts tests/unit/register-user.test.ts
git commit -m "feat: add registration domain logic with gmail.com domain gate"
```

---

### Task 2: Registration API route

**Files:**
- Create: `src/app/api/auth/register/route.ts`
- Test: `tests/unit/register-route.test.ts`

**Interfaces:**
- Consumes: `registerSchema`, `registerUser` from Task 1 (`@/lib/register`); `recordAudit` from `@/lib/audit`; `prisma` from `@/lib/prisma`.
- Produces: `POST` handler returning `201` with `{ ok: true }` on success, `400` with `{ error: string }` on validation failure, `409` with `{ error: string }` on duplicate email.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/register-route.test.ts
import { describe, expect, test, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/auth/register/route'

const { recordAuditMock } = vi.hoisted(() => ({ recordAuditMock: vi.fn() }))
vi.mock('@/lib/audit', () => ({ recordAudit: recordAuditMock }))

const { registerUserMock } = vi.hoisted(() => ({ registerUserMock: vi.fn() }))
vi.mock('@/lib/register', async () => {
  const actual = await vi.importActual<typeof import('@/lib/register')>('@/lib/register')
  return { ...actual, registerUser: registerUserMock }
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    recordAuditMock.mockReset()
    registerUserMock.mockReset()
  })

  test('rejects invalid input with 400 before touching the database', async () => {
    const response = await POST(jsonRequest({ name: '', email: 'not-gmail@hotmail.com', password: 'x', confirmPassword: 'y' }))
    expect(response.status).toBe(400)
    expect(registerUserMock).not.toHaveBeenCalled()
  })

  test('returns 409 when registerUser reports EMAIL_TAKEN', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: false, error: 'EMAIL_TAKEN' })
    const response = await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1' }))
    expect(response.status).toBe(409)
    expect(recordAuditMock).not.toHaveBeenCalled()
  })

  test('creates the user, audits it, and returns 201', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: true, userId: 'new-user-id' })
    const response = await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1' }))
    expect(response.status).toBe(201)
    expect(recordAuditMock).toHaveBeenCalledWith({ userId: 'new-user-id', action: 'สมัครสมาชิก' })
  })

  test('ignores an injected role field — registerUser is never called with one', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: true, userId: 'new-user-id' })
    await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1', role: 'ADMIN' }))
    expect(registerUserMock).toHaveBeenCalledWith(expect.anything(), expect.not.objectContaining({ role: expect.anything() }))
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/register-route.test.ts`
Expected: FAIL with "Cannot find module '@/app/api/auth/register/route'"

- [ ] **Step 3: Implement `src/app/api/auth/register/route.ts`**

`export async function POST(request: Request)`: `const body = await request.json()`; `const parsed = registerSchema.safeParse(body)`; if `!parsed.success`, return `NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })`; else `const result = await registerUser(prisma, parsed.data)`; if `!result.ok`, return `NextResponse.json({ error: 'อีเมลนี้ถูกใช้สมัครแล้ว' }, { status: 409 })`; else `await recordAudit({ userId: result.userId, action: 'สมัครสมาชิก' })` then `return NextResponse.json({ ok: true }, { status: 201 })`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/register-route.test.ts`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/app/api/auth/register/route.ts tests/unit/register-route.test.ts
git commit -m "feat: add POST /api/auth/register route"
```

---

### Task 3: Middleware allowlist for /register

**Files:**
- Modify: `src/middleware.ts:4-8`
- Test: `tests/unit/middleware-matcher.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: `isProtectedPath` now also returns `false` for `/register` and `/register/*`.

- [ ] **Step 1: Write the failing test**

Add to `tests/unit/middleware-matcher.test.ts`, inside the existing `describe('isProtectedPath')` block:

```ts
  test('excludes /register the same way it excludes /login', () => {
    expect(isProtectedPath('/register')).toBe(false)
    expect(isProtectedPath('/registerable')).toBe(true) // prefix match must not over-exclude
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/middleware-matcher.test.ts`
Expected: FAIL — `isProtectedPath('/register')` currently returns `true`

- [ ] **Step 3: Update `isProtectedPath` in `src/middleware.ts`**

Extend the existing boolean expression with `&& pathname !== '/register' && !pathname.startsWith('/register/')`, same style as the `/login` checks already there.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/middleware-matcher.test.ts`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/middleware.ts tests/unit/middleware-matcher.test.ts
git commit -m "fix: exclude /register from the auth middleware"
```

---

### Task 4: Registration page

**Files:**
- Create: `src/app/(auth)/register/page.tsx`
- Modify: `src/app/(auth)/login/page.tsx` (add a link to `/register`)
- Test: `tests/unit/register-form.test.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks directly (calls `POST /api/auth/register` over `fetch`); `useRouter` from `next/navigation`.
- Produces: a page whose successful submission navigates to `/login?registered=1`.

- [ ] **Step 1: Write the failing tests**

```tsx
// tests/unit/register-form.test.tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import RegisterPage from '@/app/(auth)/register/page'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

describe('RegisterPage', () => {
  beforeEach(() => {
    push.mockReset()
    vi.stubGlobal('fetch', vi.fn())
  })

  async function fillValidForm() {
    await userEvent.type(screen.getByLabelText('ชื่อ-นามสกุล'), 'ทดสอบ ระบบ')
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@gmail.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'password1')
    await userEvent.type(screen.getByLabelText('ยืนยันรหัสผ่าน'), 'password1')
  }

  test('submit is disabled until all fields are filled', () => {
    render(<RegisterPage />)
    expect(screen.getByRole('button', { name: 'สมัครสมาชิก' })).toBeDisabled()
  })

  test('redirects to /login?registered=1 on success', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 201 }))
    render(<RegisterPage />)
    await fillValidForm()
    await userEvent.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }))
    expect(push).toHaveBeenCalledWith('/login?registered=1')
  })

  test('shows the server error message when the email is already registered', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'อีเมลนี้ถูกใช้สมัครแล้ว' }), { status: 409 })
    )
    render(<RegisterPage />)
    await fillValidForm()
    await userEvent.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('อีเมลนี้ถูกใช้สมัครแล้ว')
    expect(push).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/register-form.test.tsx`
Expected: FAIL with "Cannot find module '@/app/(auth)/register/page'"

- [ ] **Step 3: Implement `src/app/(auth)/register/page.tsx`**

Mirror `src/app/(auth)/login/page.tsx`'s structure: a plain client component (no `Suspense`/`useSearchParams` needed here), same `inputStyle` constant and button styling, fields with `htmlFor`/`id` pairs and exact labels `ชื่อ-นามสกุล`, `อีเมล`, `รหัสผ่าน`, `ยืนยันรหัสผ่าน`. `canSubmit` requires all four fields non-empty and not `submitting`. On submit: `fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, confirmPassword }) })`; on non-ok response, parse the JSON body and show its `error` in a `role="alert"` element (same pattern as the login page's `GENERIC_ERROR` display); on success, `router.push('/login?registered=1')`. Submit button label: `สมัครสมาชิก`.

Then in `src/app/(auth)/login/page.tsx`, add a line/link below the form pointing to `/register` (e.g. `ยังไม่มีบัญชี? สมัครสมาชิก`), styled consistently (plain `<a href="/register">`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/register-form.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add "src/app/(auth)/register/page.tsx" "src/app/(auth)/login/page.tsx" tests/unit/register-form.test.tsx
git commit -m "feat: add registration page and link from login"
```

---

### Task 5: Login page — success banner + "remember email" checkbox

**Files:**
- Modify: `src/app/(auth)/login/page.tsx`
- Modify: `tests/unit/login-form.test.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: on mount, pre-fills `email` from `localStorage` key `knowexport:rememberedEmail` if present; on successful login, writes or clears that key based on the checkbox.

- [ ] **Step 1: Write the failing tests**

Add to `tests/unit/login-form.test.tsx`:

```tsx
  test('pre-fills the email from localStorage when previously remembered', () => {
    localStorage.setItem('knowexport:rememberedEmail', 'remembered@x.com')
    render(<LoginPage />)
    expect(screen.getByLabelText('อีเมล')).toHaveValue('remembered@x.com')
    expect(screen.getByLabelText('จำอีเมลไว้ในเครื่องนี้')).toBeChecked()
    localStorage.clear()
  })

  test('remembers the email in localStorage on successful login when checked', async () => {
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByLabelText('จำอีเมลไว้ในเครื่องนี้'))
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(localStorage.getItem('knowexport:rememberedEmail')).toBe('a@x.com')
    localStorage.clear()
  })

  test('clears any remembered email on successful login when left unchecked', async () => {
    localStorage.setItem('knowexport:rememberedEmail', 'old@x.com')
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.clear(screen.getByLabelText('อีเมล'))
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByLabelText('จำอีเมลไว้ในเครื่องนี้')) // uncheck the pre-filled "remembered" state
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(localStorage.getItem('knowexport:rememberedEmail')).toBeNull()
  })

  test('still renders the form when localStorage access throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => render(<LoginPage />)).not.toThrow()
    expect(screen.getByLabelText('อีเมล')).toHaveValue('')
    spy.mockRestore()
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/login-form.test.tsx`
Expected: FAIL — no element with label `จำอีเมลไว้ในเครื่องนี้` exists yet

- [ ] **Step 3: Implement the checkbox and localStorage logic in `src/app/(auth)/login/page.tsx`**

Constant `REMEMBER_KEY = 'knowexport:rememberedEmail'`. On first render, initialize `email` and a new `remember` boolean state from a helper that reads `localStorage.getItem(REMEMBER_KEY)` inside `try/catch` (returns `null` on throw) — if present, seed `email` with it and `remember` with `true`; otherwise `remember` defaults to `false`. Add a checkbox input (`type="checkbox"`, `id="remember"`, label text `จำอีเมลไว้ในเครื่องนี้`, `checked={remember}`, `onChange` toggling state) between the password field and the submit button. In `handleSubmit`, after a successful `signIn` (no `result?.error`) and before `router.push`, wrap in `try/catch`: if `remember`, `localStorage.setItem(REMEMBER_KEY, email)`; else `localStorage.removeItem(REMEMBER_KEY)`.

Also add, above or below the form, the success banner for Task 4's redirect: read `searchParams.get('registered')` and if `'1'`, render a non-error confirmation message (e.g. `สมัครสมาชิกสำเร็จ กรุณาเข้าสู่ระบบ`) — this belongs here because `LoginForm` already has `searchParams` in scope for `callbackUrl`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/login-form.test.tsx`
Expected: PASS (all tests, including the pre-existing ones)

- [ ] **Step 5: Commit**

```bash
git add "src/app/(auth)/login/page.tsx" tests/unit/login-form.test.tsx
git commit -m "feat: add remember-email checkbox and post-registration banner to login"
```

---

### Task 6: End-to-end smoke test

**Files:**
- Modify: `tests/e2e/auth-flow.spec.ts`

**Interfaces:**
- Consumes: the running app + real database (same setup the existing two tests already rely on).

- [ ] **Step 1: Write the new e2e test**

```ts
test('registering a new account then logging in reaches the shell', async ({ page }) => {
  const email = `e2e-${Date.now()}@gmail.com`
  await page.goto('/register')
  await page.getByLabel('ชื่อ-นามสกุล').fill('E2E Test')
  await page.getByLabel('อีเมล').fill(email)
  await page.getByLabel('รหัสผ่าน').fill('password1')
  await page.getByLabel('ยืนยันรหัสผ่าน').fill('password1')
  await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
  await expect(page).toHaveURL(/\/login\?registered=1/)

  await page.getByLabel('อีเมล').fill(email)
  await page.getByLabel('รหัสผ่าน').fill('password1')
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await expect(page.getByRole('heading', { name: 'คลังข้อมูล' })).toBeVisible()
})
```

- [ ] **Step 2: Run the e2e suite**

Run: `npx playwright test tests/e2e/auth-flow.spec.ts`
Expected: PASS (all three tests in the file, including the two pre-existing ones)

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/auth-flow.spec.ts
git commit -m "test: add e2e coverage for registration followed by login"
```
