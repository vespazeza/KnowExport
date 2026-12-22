# User Self-Registration — Design

## Intent

The app currently has a login page but no way for a new staff member to create their own account — the only `User` row is the seeded admin. Add a registration page so someone can create an account themselves, then go sign in.

## Goals

- `/register` page: name, email, password, confirm password → creates a `User` row.
- Registration restricted to emails ending in `@gmail.com` (validated client-side for UX, server-side as the actual gate).
- New accounts always get `role: STAFF` — the form can never grant `REVIEWER`/`ADMIN`.
- After a successful registration, the user lands on `/login` (not auto-signed-in) with a success indicator, matching the original request ("กรอกข้อมูล → บันทึก → เปิดหน้า login").
- Registration is audited the same way login already is (`recordAudit`, insert-only).
- Add a "remember email" checkbox to the **login** page: when checked, the email (never the password) is kept in the browser's `localStorage` and pre-filled next visit.

## Non-goals

- No email verification / confirmation link.
- No "forgot password" flow.
- No invite-code mechanism (domain restriction was chosen over invite codes).
- No remembering the password itself anywhere client-side — storing a plaintext password in the browser is a real credential-theft risk even for an internal tool, so "remember password" is implemented as "remember email."

## Constraints

- Stack is fixed: Next.js App Router, NextAuth v4 (Credentials provider), Prisma 7 + PostgreSQL, `bcryptjs` for hashing (cost 10, matching `prisma/seed.ts`), `zod` for validation (already a dependency, unused so far).
- `User` table already has everything needed (`name`, `email` unique, `passwordHash`, `role`) — no migration required.
- `src/middleware.ts` protects every route except an explicit allowlist; `/register` must be added or it's unreachable by a signed-out visitor.
- `AuditLog.userId` is a required FK, so the audit call must happen *after* `User.create` succeeds, not before.

## Approach

There is one approach that fits the existing code, not several to choose between:

- A `POST /api/auth/register` route handler, the same shape as the existing `/api/auth/[...nextauth]` wiring, calling a small testable domain function — mirroring how `authorizeCredentials` in `src/lib/auth.ts` is kept separate from the NextAuth callback for unit testing.
- A `register/page.tsx` client component styled exactly like `login/page.tsx` (inline styles against the same CSS custom properties, Thai copy, same disabled-until-valid submit pattern).
- This keeps the registration flow consistent with how login already works instead of introducing a new pattern (e.g., a server action) for just one feature.

## Decided

- Validation lives in a zod schema (`registerSchema`) exported from a new `src/lib/register.ts`, alongside `registerUser(db, input)` — same dependency-injection style as `authorizeCredentials` so it's unit-testable without a real database.
- Password minimum length: 8 characters.
- Duplicate email → HTTP 409 with a Thai message saying the email is already registered. Unlike login, registration *can* reveal "this email is taken" — that's normal registration UX, not the enumeration risk the login form deliberately avoids.
- Email domain check: `email.toLowerCase().endsWith('@gmail.com')`.
- "Remember email" storage key and exact UI copy are left to the builder (not user-specified beyond "checkbox to remember").

## What's left to the builder

- Exact wording of validation error messages beyond what's pinned above.
- Exact `localStorage` key name for the remembered email.
- Whether the success state on `/login` after registration is a query param (`?registered=1`) or some other mechanism — left to the implementer, following the existing `callbackUrl` query-param convention already used on that page.
