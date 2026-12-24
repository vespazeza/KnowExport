'use client'

import { useEffect, useState } from 'react'
import type { ItemStatus, ItemType } from '@prisma/client'
import { formatThaiDate } from '@/lib/buddhist-date'
import { deleteItemAction, searchItemsAction } from '@/app/(app)/search-action'
import type { ItemRow } from '@/lib/items'

type FilterState = { q: string; topicId: string; type: string; status: string }

export function buildFilters(state: FilterState): { q?: string; topicId?: string; type?: ItemType; status?: ItemStatus } {
  const filters: { q?: string; topicId?: string; type?: ItemType; status?: ItemStatus } = {}
  if (state.q) filters.q = state.q
  if (state.topicId) filters.topicId = state.topicId
  if (state.type) filters.type = state.type as ItemType
  if (state.status) filters.status = state.status as ItemStatus
  return filters
}

const KIND_LABEL: Record<ItemType, string> = { LINK: 'ลิงก์', PDF: 'PDF', WORD: 'Word', EXCEL: 'Excel' }
const KIND_STYLE: Record<ItemType, [string, string]> = {
  LINK: ['#E9ECF2', '#36425A'],
  PDF: ['#FDE7E3', '#9B2412'],
  WORD: ['#E2EBFF', '#1D46B8'],
  EXCEL: ['#DCF4E6', '#0D6237'],
}
const STATUS_LABEL: Record<ItemStatus, string> = {
  PENDING_ANALYSIS: 'รอวิเคราะห์',
  PENDING_REVIEW: 'รอตรวจ',
  REVIEWED: 'ตรวจแล้ว',
  PUBLISHED: 'เผยแพร่แล้ว',
  LINK_SAVED: 'เก็บลิงก์',
}
const STATUS_DOT: Record<ItemStatus, string> = {
  PENDING_ANALYSIS: '#8A94A6',
  PENDING_REVIEW: '#E8590C',
  REVIEWED: '#7A1A35',
  PUBLISHED: '#0B8F55',
  LINK_SAVED: '#7A1A35',
}
const STATUS_FILTER_OPTIONS: ItemStatus[] = ['PENDING_ANALYSIS', 'PENDING_REVIEW', 'PUBLISHED', 'LINK_SAVED']
const KIND_FILTER_OPTIONS: ItemType[] = ['LINK', 'PDF', 'WORD', 'EXCEL']

function rowAction(row: ItemRow): { href: string | null; label: string } {
  if (row.type === 'LINK') return row.url ? { href: row.url, label: 'เปิดลิงก์' } : { href: null, label: 'ไม่มีลิงก์' }
  if (row.status === 'PUBLISHED') return { href: `/publish/${row.id}`, label: 'ดูสื่อ' }
  if (row.status === 'PENDING_ANALYSIS') return { href: `/review/${row.id}`, label: 'วิเคราะห์' }
  return { href: `/review/${row.id}`, label: 'ตรวจสรุป' }
}

function rowSource(row: ItemRow): string {
  if (row.type === 'LINK' && row.url) {
    try {
      return new URL(row.url).hostname.replace(/^www\./, '')
    } catch {
      return row.url
    }
  }
  return row.agency ?? ''
}

export default function LibraryView({
  topics,
  initialRows,
  initialTotal,
  pendingReview,
  pendingAnalysis,
  latestMedia,
  canDelete,
}: {
  topics: { id: string; name: string; count: number }[]
  initialRows: ItemRow[]
  initialTotal: number
  pendingReview: { id: string; title: string } | null
  pendingAnalysis: { id: string; title: string } | null
  latestMedia: { itemId: string; title: string } | null
  canDelete: boolean
}) {
  const [state, setState] = useState<FilterState>({ q: '', topicId: '', type: '', status: '' })
  const [rows, setRows] = useState(initialRows)
  const [total, setTotal] = useState(initialTotal)
  const [page, setPage] = useState(1)
  const [loadError, setLoadError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleDelete(row: ItemRow) {
    if (!window.confirm(`ลบ "${row.title}" (${row.regNo}) ออกจากคลัง? การลบนี้ย้อนกลับไม่ได้`)) return
    setLoadError('')
    setDeletingId(row.id)
    try {
      const result = await deleteItemAction(row.id)
      if (!result.ok) {
        setLoadError(result.error)
        return
      }
      setRows((prev) => prev.filter((r) => r.id !== row.id))
      setTotal((prev) => prev - 1)
    } catch {
      setLoadError('ลบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
    } finally {
      setDeletingId(null)
    }
  }

  // Reset to page 1 whenever the filters change. Done during render (the
  // pattern React recommends for "adjust state when inputs change") rather
  // than in an effect, so the fetch effect below never runs a stale page.
  const filterKey = JSON.stringify(state)
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    setPage(1)
  }

  useEffect(() => {
    let cancelled = false
    const handle = setTimeout(() => {
      searchItemsAction({ ...buildFilters(state), page })
        .then(({ rows: newRows, total: newTotal }) => {
          if (cancelled) return
          setLoadError('')
          setRows((prev) => (page === 1 ? newRows : [...prev, ...newRows]))
          setTotal(newTotal)
        })
        .catch(() => {
          if (!cancelled) setLoadError('โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่')
        })
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(handle)
    }
  }, [state, page])

  const clearFilters = () => setState({ q: '', topicId: '', type: '', status: '' })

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
        gap: 32,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px 32px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 36px)', lineHeight: 1.35, fontWeight: 700 }}>คลังข้อมูล</h1>
            <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>ค้นหาและติดตามประกาศทั้งหมดในคลัง</p>
          </div>
          <a
            href="/add"
            style={{
              boxSizing: 'border-box',
              minHeight: 48,
              padding: '0 22px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              border: 0,
              borderRadius: 'var(--radius-control)',
              fontFamily: 'Sarabun, Tahoma, sans-serif',
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
              textDecoration: 'none',
              background: 'var(--color-primary)',
              color: '#ffffff',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
              <path d="M12 5v14M5 12h14" />
            </svg>
            เพิ่มข้อมูล
          </a>
        </div>
        <div style={{ position: 'relative', maxWidth: 480 }}>
          <label htmlFor="q" style={{ position: 'absolute', left: 16, top: 13, display: 'flex', color: 'var(--color-ink-muted)' }} aria-label="ค้นในคลัง">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" />
            </svg>
          </label>
          <input
            id="q"
            type="search"
            value={state.q}
            onChange={(e) => setState((s) => ({ ...s, q: e.target.value }))}
            placeholder="ชื่อเรื่อง หน่วยงาน หรือเลขทะเบียน"
            style={{
              boxSizing: 'border-box',
              width: '100%',
              minHeight: 48,
              padding: '10px 16px 10px 46px',
              border: '1px solid #E4E8F0',
              borderRadius: 'var(--radius-control)',
              background: '#ffffff',
              color: 'var(--color-ink)',
              fontFamily: 'Sarabun, Tahoma, sans-serif',
              fontSize: 16,
            }}
          />
        </div>
      </div>

      {loadError ? (
        <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#9B2412' }}>
          {loadError}
        </p>
      ) : null}

      {pendingReview || pendingAnalysis || latestMedia ? (
        <section
          aria-label="งานที่ต้องทำต่อ"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 16 }}
        >
          {pendingReview ? (
            <a href={`/review/${pendingReview.id}`} style={taskCardStyle}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--color-ink-muted)' }}>
                  <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 99, background: '#E8590C' }} />
                  รอคุณตรวจ
                </span>
                <strong style={{ fontSize: 21, lineHeight: 1.45, fontWeight: 700 }}>{pendingReview.title}</strong>
              </span>
              <span style={taskCardLinkStyle}>
                ตรวจสรุป
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          ) : null}
          {pendingAnalysis ? (
            <a href={`/review/${pendingAnalysis.id}`} style={taskCardStyle}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--color-ink-muted)' }}>
                  <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 99, background: '#8A94A6' }} />
                  รอวิเคราะห์
                </span>
                <strong style={{ fontSize: 21, lineHeight: 1.45, fontWeight: 700 }}>{pendingAnalysis.title}</strong>
              </span>
              <span style={taskCardLinkStyle}>
                เริ่มวิเคราะห์
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          ) : null}
          {latestMedia ? (
            <a href={`/publish/${latestMedia.itemId}`} style={taskCardStyle}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--color-ink-muted)' }}>
                  <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 99, background: '#0B8F55' }} />
                  สื่อที่เผยแพร่ล่าสุด
                </span>
                <strong style={{ fontSize: 21, lineHeight: 1.45, fontWeight: 700 }}>{latestMedia.title}</strong>
              </span>
              <span style={taskCardLinkStyle}>
                นำไปใช้ซ้ำ
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
          ) : null}
        </section>
      ) : null}

      <section aria-label="รายการในคลัง" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div role="group" aria-label="ประเภทข้อมูล" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, topicId: '' }))}
            aria-pressed={state.topicId === ''}
            style={{
              minHeight: 46,
              padding: '0 18px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              border: 0,
              borderRadius: 99,
              cursor: 'pointer',
              fontFamily: 'Sarabun, Tahoma, sans-serif',
              fontSize: 16,
              fontWeight: 500,
              background: state.topicId === '' ? '#101828' : '#ffffff',
              color: state.topicId === '' ? '#ffffff' : 'var(--color-ink)',
            }}
          >
            ทุกประเภทข้อมูล
            <span style={{ fontSize: 14, color: state.topicId === '' ? '#D5DAE5' : 'var(--color-ink-muted)' }}>
              {topics.reduce((sum, t) => sum + t.count, 0)}
            </span>
          </button>
          {topics.map((t) => {
            const on = state.topicId === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setState((s) => ({ ...s, topicId: t.id }))}
                aria-pressed={on}
                style={{
                  minHeight: 46,
                  padding: '0 18px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  border: 0,
                  borderRadius: 99,
                  cursor: 'pointer',
                  fontFamily: 'Sarabun, Tahoma, sans-serif',
                  fontSize: 16,
                  fontWeight: 500,
                  background: on ? '#101828' : '#ffffff',
                  color: on ? '#ffffff' : 'var(--color-ink)',
                }}
              >
                {t.name}
                <span style={{ fontSize: 14, color: on ? '#D5DAE5' : 'var(--color-ink-muted)' }}>{t.count}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            padding: '10px 10px 12px',
          }}
        >
          <div
            style={{
              padding: '10px 12px 14px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div
              role="group"
              aria-label="ชนิดข้อมูล"
              style={{ padding: 4, display: 'flex', flexWrap: 'wrap', gap: 2, borderRadius: 14, background: '#EEF1F6' }}
            >
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, type: '' }))}
                aria-pressed={state.type === ''}
                style={segmentStyle(state.type === '')}
              >
                ทั้งหมด
              </button>
              {KIND_FILTER_OPTIONS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, type: k }))}
                  aria-pressed={state.type === k}
                  style={segmentStyle(state.type === k)}
                >
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
              <span aria-live="polite" style={{ fontSize: 15, color: 'var(--color-ink-muted)' }}>
                พบ {total} รายการ
              </span>
              <select
                aria-label="สถานะ"
                value={state.status}
                onChange={(e) => setState((s) => ({ ...s, status: e.target.value }))}
                style={{
                  boxSizing: 'border-box',
                  minHeight: 48,
                  padding: '10px 14px',
                  border: '1px solid #7D889B',
                  borderRadius: 'var(--radius-control)',
                  background: '#ffffff',
                  color: 'var(--color-ink)',
                  fontFamily: 'Sarabun, Tahoma, sans-serif',
                  fontSize: 16,
                  width: 176,
                }}
              >
                <option value="">ทุกสถานะ</option>
                {STATUS_FILTER_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {rows.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="t" style={{ width: '100%', minWidth: 860 }}>
                <thead>
                  <tr>
                    <th scope="col" style={thStyle('8%')}>
                      ชนิด
                    </th>
                    <th scope="col" style={thStyle('45%')}>
                      เรื่อง
                    </th>
                    <th scope="col" style={thStyle('16%')}>
                      ประเภทข้อมูล
                    </th>
                    <th scope="col" style={thStyle('15%')}>
                      สถานะ
                    </th>
                    <th scope="col" style={thStyle('16%')} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const action = rowAction(row)
                    const [bg, fg] = KIND_STYLE[row.type]
                    return (
                      <tr key={row.id}>
                        <td style={tdStyle}>
                          <span
                            style={{
                              flex: '0 0 auto',
                              boxSizing: 'border-box',
                              width: 52,
                              height: 44,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: 12,
                              fontSize: 14,
                              fontWeight: 600,
                              background: bg,
                              color: fg,
                            }}
                          >
                            {KIND_LABEL[row.type]}
                          </span>
                        </td>
                        <th scope="row" style={{ ...tdStyle, textAlign: 'left', fontWeight: 400 }}>
                          <span style={{ display: 'block', fontSize: 16, fontWeight: 600 }}>{row.title}</span>
                          <span style={{ display: 'block', fontSize: 14, color: 'var(--color-ink-muted)' }}>
                            {rowSource(row)} · {row.regNo} · {formatThaiDate(row.announcedAt ?? row.createdAt)}
                          </span>
                        </th>
                        <td style={tdStyle}>{row.topic.name}</td>
                        <td style={tdStyle}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                            <span
                              aria-hidden="true"
                              style={{ width: 9, height: 9, borderRadius: 99, background: STATUS_DOT[row.status] }}
                            />
                            {STATUS_LABEL[row.status]}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            {action.href ? (
                              <a
                                href={action.href}
                                aria-label={`${action.label} ${row.title}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  minHeight: 44,
                                  padding: '0 16px',
                                  borderRadius: 12,
                                  background: '#F4E7EC',
                                  color: 'var(--color-primary)',
                                  fontWeight: 600,
                                  textDecoration: 'none',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {action.label}
                              </a>
                            ) : (
                              <span
                                aria-label={`${action.label} ${row.title}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  minHeight: 44,
                                  padding: '0 16px',
                                  borderRadius: 12,
                                  color: 'var(--color-ink-muted)',
                                  fontWeight: 600,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {action.label}
                              </span>
                            )}
                            {canDelete ? (
                              <button
                                type="button"
                                disabled={deletingId === row.id}
                                onClick={() => handleDelete(row)}
                                aria-label={`ลบ ${row.title}`}
                                style={{
                                  minHeight: 44,
                                  padding: '0 14px',
                                  border: 0,
                                  borderRadius: 12,
                                  background: 'transparent',
                                  color: '#9B2412',
                                  fontFamily: 'Sarabun, Tahoma, sans-serif',
                                  fontSize: 15,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                ลบ
                              </button>
                            ) : null}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {rows.length < total ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '18px 0 6px' }}>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    style={{
                      minHeight: 44,
                      padding: '0 20px',
                      border: 0,
                      borderRadius: 'var(--radius-control)',
                      fontFamily: 'Sarabun, Tahoma, sans-serif',
                      fontSize: 15,
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: '#E6EAF3',
                      color: 'var(--color-ink)',
                    }}
                  >
                    โหลดเพิ่ม
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div
              style={{
                padding: '48px 24px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 12,
              }}
            >
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>ยังไม่มีเรื่องนี้ในคลัง</h2>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>ลองใช้คำที่สั้นลง หรือล้างตัวกรองแล้วค้นใหม่</p>
              <button
                type="button"
                onClick={clearFilters}
                style={{
                  minHeight: 48,
                  padding: '8px 20px',
                  border: 0,
                  borderRadius: 'var(--radius-control)',
                  fontFamily: 'Sarabun, Tahoma, sans-serif',
                  fontSize: 16,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: '#E6EAF3',
                  color: 'var(--color-ink)',
                }}
              >
                ล้างตัวกรอง
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

const taskCardStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  minHeight: 164,
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: 18,
  borderRadius: 'var(--radius-card)',
  background: '#ffffff',
  boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
  color: 'var(--color-ink)',
  textDecoration: 'none',
}

const taskCardLinkStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 16,
  fontWeight: 600,
  color: 'var(--color-primary)',
}

function segmentStyle(on: boolean): React.CSSProperties {
  return {
    minHeight: 44,
    padding: '0 16px',
    border: 0,
    borderRadius: 11,
    cursor: 'pointer',
    fontFamily: 'Sarabun, Tahoma, sans-serif',
    fontSize: 15,
    fontWeight: 600,
    background: on ? '#ffffff' : 'transparent',
    color: on ? 'var(--color-ink)' : 'var(--color-ink-muted)',
    boxShadow: on ? '0 1px 3px rgba(16,24,40,.18)' : 'none',
  }
}

function thStyle(width: string): React.CSSProperties {
  return {
    padding: '8px 12px 10px',
    textAlign: 'left',
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--color-ink-muted)',
    borderBottom: '1px solid #E9ECF2',
    width,
  }
}

const tdStyle: React.CSSProperties = {
  padding: '13px 12px',
  fontSize: 15,
  lineHeight: 1.55,
  verticalAlign: 'middle',
  borderBottom: '1px solid #E9ECF2',
}
