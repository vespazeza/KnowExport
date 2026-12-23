'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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

export default function RegisterPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const nameAutofill = useAutofillSync(setName)
  const emailAutofill = useAutofillSync(setEmail)
  const passwordAutofill = useAutofillSync(setPassword)
  const confirmPasswordAutofill = useAutofillSync(setConfirmPassword)

  const canSubmit =
    name.trim() !== '' && email.trim() !== '' && password !== '' && confirmPassword !== '' && !submitting

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return

    setSubmitting(true)
    setError('')

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, confirmPassword }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setError(body.error ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่')
        setSubmitting(false)
        return
      }

      router.push('/login?registered=1')
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>สมัครสมาชิก</h1>

      {error ? (
        <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#9B2412' }}>
          {error}
        </p>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label htmlFor="name" style={{ fontSize: 15, fontWeight: 600 }}>
          ชื่อ-นามสกุล
        </label>
        <input
          id="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          ref={nameAutofill}
          style={inputStyle}
        />
      </div>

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
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          ref={passwordAutofill}
          style={inputStyle}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label htmlFor="confirmPassword" style={{ fontSize: 15, fontWeight: 600 }}>
          ยืนยันรหัสผ่าน
        </label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          ref={confirmPasswordAutofill}
          style={inputStyle}
        />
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
        สมัครสมาชิก
      </button>

      <a href="/login" style={{ fontSize: 15, color: 'var(--color-primary)' }}>
        มีบัญชีแล้ว? เข้าสู่ระบบ
      </a>
    </form>
  )
}
