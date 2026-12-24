import { connection } from 'next/server'
import { searchItems } from '@/lib/items'

// Live DB read behind the already-dynamic auth layout — opt out of the
// static-shell attempt the same way src/app/(app)/add/page.tsx does.
export const instant = false

export default async function ReviewIndexPage() {
  await connection()
  const { rows } = await searchItems({ status: 'PENDING_REVIEW' })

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
        <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 36px)', lineHeight: 1.35, fontWeight: 700 }}>ตรวจสรุป</h1>
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>รายการที่รอการตรวจสรุปก่อนนำไปใช้</p>
      </div>

      {rows.length === 0 ? (
        <p
          style={{
            margin: 0,
            padding: '24px 20px',
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            color: 'var(--color-ink-muted)',
          }}
        >
          ไม่มีรายการที่รอการตรวจสรุปในขณะนี้
        </p>
      ) : (
        <div
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            padding: '6px 0',
          }}
        >
          {rows.map((item, index) => (
            <a
              key={item.id}
              href={`/review/${item.id}`}
              style={{
                padding: '16px 20px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '4px 16px',
                textDecoration: 'none',
                color: 'var(--color-ink)',
                borderBottom: index < rows.length - 1 ? '1px solid #E9ECF2' : 0,
              }}
            >
              <span>
                <span style={{ display: 'block', fontSize: 14, color: 'var(--color-ink-muted)' }}>
                  {item.regNo} · {item.topic.name}
                </span>
                <span style={{ display: 'block', fontSize: 16, fontWeight: 600 }}>{item.title}</span>
              </span>
            </a>
          ))}
        </div>
      )}
    </main>
  )
}
