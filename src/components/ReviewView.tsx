'use client'

import { useState, useTransition } from 'react'
import { updateSummary, updateItemTopic, togglePointVerified } from '@/app/(app)/review/[id]/actions'

type ReviewItem = {
  id: string
  regNo: string
  title: string
  status: 'PENDING_REVIEW' | 'REVIEWED'
  analysisError: string | null
}

type ReviewPoint = {
  id: string
  heading: string
  text: string
  clauseRef: string
  sourceQuote: string
  verifiedAt: string | Date | null
}

type ReviewViewProps = {
  item: ReviewItem
  extractedText: string
  topics: { id: string; name: string }[]
  currentTopicId: string
  suggestedTopic: { id: string; name: string } | null
  summary: { id: string; shortText: string; notFound: string[] }
  points: ReviewPoint[]
}

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  borderRadius: 'var(--radius-card)',
  boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
}

const buttonBase: React.CSSProperties = {
  boxSizing: 'border-box',
  minHeight: 48,
  padding: '8px 20px',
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
}

export default function ReviewView({
  item,
  extractedText,
  topics,
  currentTopicId,
  suggestedTopic,
  summary,
  points,
}: ReviewViewProps) {
  const [shortText, setShortText] = useState(summary.shortText)
  const [topicId, setTopicId] = useState(currentTopicId)
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null)
  const [verifiedIds, setVerifiedIds] = useState<Set<string>>(
    new Set(points.filter((p) => p.verifiedAt).map((p) => p.id))
  )
  const [, startTransition] = useTransition()

  function applyTopic(newTopicId: string) {
    setTopicId(newTopicId)
    startTransition(() => {
      updateItemTopic(item.id, newTopicId)
    })
  }

  const selectedPoint = points.find((p) => p.id === selectedPointId) ?? null
  const verifiedCount = points.filter((p) => verifiedIds.has(p.id)).length
  const allVerified = points.length > 0 && verifiedCount === points.length
  const progressPct = points.length > 0 ? (verifiedCount / points.length) * 100 : 0

  function renderExtractedText() {
    if (!selectedPoint) return extractedText
    const idx = extractedText.indexOf(selectedPoint.sourceQuote)
    if (idx === -1) return extractedText

    const before = extractedText.slice(0, idx)
    const match = extractedText.slice(idx, idx + selectedPoint.sourceQuote.length)
    const after = extractedText.slice(idx + selectedPoint.sourceQuote.length)
    return (
      <>
        {before}
        <mark>{match}</mark>
        {after}
      </>
    )
  }

  function handleToggle(pointId: string, checked: boolean) {
    setVerifiedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(pointId)
      else next.delete(pointId)
      return next
    })
    startTransition(() => {
      togglePointVerified(pointId, checked)
    })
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
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px 32px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 36px)', lineHeight: 1.35, fontWeight: 700 }}>ตรวจสรุปก่อนนำไปใช้</h1>
          <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
            {item.regNo} · {item.title}
          </p>
        </div>
        <a href="/history" style={{ ...buttonBase, background: '#E6EAF3', color: 'var(--color-ink)' }}>
          ดูประวัติของฉบับนี้
        </a>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 }}>
        <section aria-label="ต้นฉบับเอกสาร" style={{ ...cardStyle, flex: '1 1 400px', minWidth: 0, boxSizing: 'border-box', padding: 32 }}>
          <div style={{ whiteSpace: 'pre-wrap', fontSize: 16, lineHeight: 1.85 }}>{renderExtractedText()}</div>
        </section>

        <section aria-label="สรุปจากระบบ" style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="sum" style={{ margin: 0, fontSize: 21, lineHeight: 1.45, fontWeight: 600 }}>
              สรุปสั้น
            </label>
            <textarea
              id="sum"
              value={shortText}
              onChange={(e) => setShortText(e.target.value)}
              onBlur={() => startTransition(() => updateSummary(summary.id, shortText))}
              style={{
                boxSizing: 'border-box',
                width: '100%',
                minHeight: 92,
                padding: '10px 14px',
                border: '1px solid #7D889B',
                borderRadius: 'var(--radius-control)',
                background: '#ffffff',
                color: 'var(--color-ink)',
                fontFamily: 'Sarabun, Tahoma, sans-serif',
                fontSize: 16,
                lineHeight: 1.7,
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="topic" style={{ margin: 0, fontSize: 21, lineHeight: 1.45, fontWeight: 600 }}>
              ประเภทข้อมูล
            </label>
            {suggestedTopic && suggestedTopic.id !== topicId ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px 16px',
                  padding: '12px 16px',
                  background: '#FFF0DE',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <span style={{ fontSize: 15, lineHeight: 1.6 }}>
                  AI แนะนำ: <strong>{suggestedTopic.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => applyTopic(suggestedTopic.id)}
                  style={{ ...buttonBase, minHeight: 40, padding: '0 16px', fontSize: 14, background: 'var(--color-primary)', color: '#ffffff' }}
                >
                  ใช้คำแนะนำนี้
                </button>
              </div>
            ) : null}
            <select
              id="topic"
              value={topicId}
              onChange={(e) => applyTopic(e.target.value)}
              style={{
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
              }}
            >
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px 16px' }}>
            <h2 style={{ margin: 0, fontSize: 21, lineHeight: 1.45, fontWeight: 600 }}>สาระสำคัญ</h2>
            <span aria-live="polite" style={{ fontWeight: 600 }}>
              ตรวจแล้ว {verifiedCount} จาก {points.length} ข้อ
            </span>
          </div>
          <div aria-hidden="true" style={{ height: 8, borderRadius: 99, overflow: 'hidden', background: '#DDE2EC' }}>
            <div style={{ height: 8, borderRadius: 99, background: 'var(--color-primary)', transition: 'width .5s ease-out', width: `${progressPct}%` }} />
          </div>

          {points.length === 0 ? (
            <p style={{ ...cardStyle, margin: 0, padding: '24px 20px', color: 'var(--color-ink-muted)' }}>
              ไม่มีสาระสำคัญที่สกัดได้จากเอกสารนี้ — ตรวจสอบเอกสารต้นฉบับก่อนสร้างสื่อประชาสัมพันธ์
            </p>
          ) : (
            <div style={{ ...cardStyle, padding: '6px 0' }}>
              {points.map((point, index) => (
                <div
                  key={point.id}
                  style={{
                    padding: '16px 20px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '10px 16px',
                    borderBottom: index < points.length - 1 ? '1px solid #E9ECF2' : 0,
                  }}
                >
                  <label style={{ flex: '1 1 340px', minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'flex-start', gap: 14, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={verifiedIds.has(point.id)}
                      onChange={(e) => handleToggle(point.id, e.target.checked)}
                      style={{ flex: '0 0 auto', width: 24, height: 24, margin: '2px 0 0', accentColor: 'var(--color-primary)' }}
                    />
                    <span>
                      <span style={{ display: 'block', fontSize: 14, color: 'var(--color-ink-muted)' }}>
                        {point.heading} · {point.clauseRef}
                      </span>
                      <span style={{ display: 'block', fontSize: 16, fontWeight: 600, lineHeight: 1.6 }}>{point.text}</span>
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSelectedPointId(point.id)}
                    aria-pressed={selectedPointId === point.id}
                    style={{
                      minHeight: 44,
                      padding: '0 16px',
                      border: 0,
                      borderRadius: 12,
                      cursor: 'pointer',
                      fontFamily: 'Sarabun, Tahoma, sans-serif',
                      fontSize: 15,
                      fontWeight: 600,
                      color: 'var(--color-ink)',
                      background: selectedPointId === point.id ? '#FFE9A8' : '#EEF1F6',
                    }}
                  >
                    ดูข้อ {index + 1}
                  </button>
                </div>
              ))}
            </div>
          )}

          {summary.notFound.map((entry) => (
            <div key={entry} style={{ padding: '18px 20px', background: '#FFF0DE', borderRadius: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong style={{ fontSize: 16, fontWeight: 600, color: '#7A3300' }}>ไม่พบเรื่อง{entry}ในเอกสาร</strong>
              <span style={{ fontSize: 15, lineHeight: 1.65 }}>ระบบจะไม่เติมคำตอบเอง ควรสอบถามหน่วยงานที่ออกประกาศก่อนตอบผู้ส่งออก</span>
            </div>
          ))}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 12 }}>
            {points.length === 0 || !allVerified ? (
              <button
                type="button"
                disabled
                style={{ ...buttonBase, background: '#E4E8F0', color: 'var(--color-ink-muted)', cursor: 'not-allowed' }}
              >
                ตรวจให้ครบก่อนสร้างสื่อ
              </button>
            ) : (
              <a href={`/publish/${item.id}`} style={{ ...buttonBase, background: 'var(--color-primary)', color: '#ffffff' }}>
                สร้างสื่อประชาสัมพันธ์
              </a>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
