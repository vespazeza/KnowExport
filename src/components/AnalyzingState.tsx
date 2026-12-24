'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { startAnalysis, retryAnalysis } from '@/app/(app)/review/[id]/actions'

type AnalyzingStateProps = {
  itemId: string
  isFailed?: boolean
  analysisError?: string | null
}

export default function AnalyzingState({ itemId, isFailed = false, analysisError = null }: AnalyzingStateProps) {
  const router = useRouter()
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    if (isFailed) return // wait for an explicit "ลองใหม่" click instead of auto-retrying a known failure

    let cancelled = false
    startAnalysis(itemId).finally(() => {
      if (!cancelled) router.refresh()
    })
    return () => {
      cancelled = true
    }
  }, [itemId, isFailed, router])

  async function handleRetry() {
    setRetrying(true)
    await retryAnalysis(itemId)
    setRetrying(false)
    router.refresh()
  }

  return (
    <main
      className="pad"
      style={{
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: 1280,
        margin: '0 auto',
        padding: '40px 40px 56px',
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 36px)', lineHeight: 1.35, fontWeight: 700 }}>ตรวจสรุปก่อนนำไปใช้</h1>
      </div>

      {isFailed ? (
        <div
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            padding: 32,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            maxWidth: 560,
          }}
        >
          <p role="alert" style={{ margin: 0, fontWeight: 600, color: '#9B2412' }}>
            {analysisError ?? 'วิเคราะห์เอกสารไม่สำเร็จ'}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            style={{
              alignSelf: 'flex-start',
              boxSizing: 'border-box',
              minHeight: 48,
              padding: '8px 20px',
              border: 0,
              borderRadius: 'var(--radius-control)',
              fontFamily: 'Sarabun, Tahoma, sans-serif',
              fontSize: 16,
              fontWeight: 600,
              cursor: retrying ? 'not-allowed' : 'pointer',
              background: 'var(--color-primary)',
              color: '#ffffff',
            }}
          >
            {retrying ? 'กำลังลองใหม่...' : 'ลองใหม่'}
          </button>
        </div>
      ) : (
        <p aria-live="polite" style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
          กำลังวิเคราะห์เอกสาร กรุณารอสักครู่...
        </p>
      )}
    </main>
  )
}
