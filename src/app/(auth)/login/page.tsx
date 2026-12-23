'use client'

import { Suspense, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAutofillSync } from '@/lib/use-autofill-sync'

const inputStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  width: '100%',
  minHeight: 48,
  padding: '10px 14px',
  border: '1px solid #7D889B',
  borderRadius: 'var(--radius-control)',
  background: '#ffffff',
  color: 'var(--color-ink)',
  fontFamily: 'Sarabun, Tahoma, sans-serif',
  fontSize: 16,
}

const GENERIC_ERROR = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
const REMEMBER_KEY = 'knowexport:rememberedEmail'

// localStorage can throw (private browsing, blocked site data) — remembering
// an email is a convenience, never worth crashing the login form over.
function getRememberedEmail(): string | null {
  try {
    return localStorage.getItem(REMEMBER_KEY)
  } catch {
    return null
  }
}

// Only a same-origin relative path is a safe redirect target; anything
// else (an absolute URL, or a protocol-relative "//host" that the browser
// still treats as absolute) could send a user who just typed valid
// credentials to an attacker-controlled page.
function safeCallbackUrl(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/'
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState(() => getRememberedEmail() ?? '')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(() => getRememberedEmail() !== null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const justRegistered = searchParams.get('registered') === '1'

  const emailAutofill = useAutofillSync(setEmail)
  const passwordAutofill = useAutofillSync(setPassword)

  const canSubmit = email.trim() !== '' && password !== '' && !submitting

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return

    setSubmitting(true)
    setError('')

    const result = await signIn('credentials', { redirect: false, email, password })

    if (result?.error) {
      setError(GENERIC_ERROR)
      setSubmitting(false)
      return
    }

    try {
      if (remember) {
        localStorage.setItem(REMEMBER_KEY, email)
      } else {
        localStorage.removeItem(REMEMBER_KEY)
      }
    } catch {
      // ignore — remembering the email is a convenience, not a requirement
    }

    router.push(safeCallbackUrl(searchParams.get('callbackUrl')))
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>เข้าสู่ระบบ</h1>

      {justRegistered ? (
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-primary)' }}>
          สมัครสมาชิกสำเร็จ กรุณาเข้าสู่ระบบ
        </p>
      ) : null}

      {error ? (
        <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#9B2412' }}>
          {error}
        </p>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label htmlFor="email" style={{ fontSize: 15, fontWeight: 600 }}>
          อีเมล
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          ref={emailAutofill}
          style={inputStyle}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label htmlFor="password" style={{ fontSize: 15, fontWeight: 600 }}>
          รหัสผ่าน
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          ref={passwordAutofill}
          style={inputStyle}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          id="remember"
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
        />
        <label htmlFor="remember" style={{ fontSize: 15 }}>
          จำอีเมลไว้ในเครื่องนี้
        </label>
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        style={{
          boxSizing: 'border-box',
          minHeight: 48,
          padding: '8px 20px',
          border: 0,
          borderRadius: 'var(--radius-control)',
          fontFamily: 'Sarabun, Tahoma, sans-serif',
          fontSize: 16,
          fontWeight: 600,
          cursor: canSubmit ? 'pointer' : 'not-allowed',
          background: canSubmit ? 'var(--color-primary)' : '#E4E8F0',
          color: canSubmit ? '#ffffff' : 'var(--color-ink-muted)',
        }}
      >
        เข้าสู่ระบบ
      </button>

      <a href="/register" style={{ fontSize: 15, color: 'var(--color-primary)' }}>
        ยังไม่มีบัญชี? สมัครสมาชิก
      </a>
    </form>
  )
}
