'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { checkLinks, submitAdd, type LinkCheckResult, type SavedItem } from '@/app/(app)/add/actions'
import { formatThaiDate } from '@/lib/buddhist-date'

const MAX_FILE_BYTES = 50 * 1024 * 1024
const ACCEPTED_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx']
const KIND_LABEL: Record<string, string> = {
  pdf: 'PDF',
  doc: 'Word',
  docx: 'Word',
  xls: 'Excel',
  xlsx: 'Excel',
}
const KIND_STYLE: Record<string, [string, string]> = {
  pdf: ['#FDE7E3', '#9B2412'],
  doc: ['#E2EBFF', '#1D46B8'],
  docx: ['#E2EBFF', '#1D46B8'],
  xls: ['#DCF4E6', '#0D6237'],
  xlsx: ['#DCF4E6', '#0D6237'],
}

function extOf(name: string): string {
  return name.split('.').pop()?.toLowerCase() ?? ''
}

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
}

const TYPE_LABEL: Record<SavedItem['type'], string> = { LINK: 'ลิงก์', PDF: 'PDF', WORD: 'Word', EXCEL: 'Excel' }
const TYPE_STYLE: Record<SavedItem['type'], [string, string]> = {
  LINK: ['#E6EAF3', '#36425A'],
  PDF: ['#FDE7E3', '#9B2412'],
  WORD: ['#E2EBFF', '#1D46B8'],
  EXCEL: ['#DCF4E6', '#0D6237'],
}

export default function AddForm({ topics }: { topics: { id: string; name: string }[] }) {
  const router = useRouter()
  const [links, setLinks] = useState('')
  const [found, setFound] = useState<LinkCheckResult[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [badFiles, setBadFiles] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const [topicId, setTopicId] = useState(topics[0]?.id ?? '')
  const [agency, setAgency] = useState('')
  const [announcedAt, setAnnouncedAt] = useState('')
  const [replacesRegNo, setReplacesRegNo] = useState('')

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [savedItems, setSavedItems] = useState<SavedItem[]>([])

  useEffect(() => {
    const handle = setTimeout(() => {
      checkLinks(links).then(setFound).catch(() => {})
    }, 300)
    return () => clearTimeout(handle)
  }, [links])

  const fileInputRef = useRef<HTMLInputElement>(null)

  function addFiles(list: FileList | null) {
    const incoming = Array.from(list ?? [])
    const ok = incoming.filter((f) => ACCEPTED_EXTENSIONS.includes(extOf(f.name)) && f.size <= MAX_FILE_BYTES)
    const rejected = incoming.filter((f) => !ACCEPTED_EXTENSIONS.includes(extOf(f.name)) || f.size > MAX_FILE_BYTES)
    setFiles((prev) => [...prev, ...ok.filter((f) => !prev.some((p) => p.name === f.name))])
    setBadFiles(
      rejected.length > 0 ? `รับเฉพาะ PDF, Word, Excel ไม่เกิน 50 MB จึงไม่ได้เพิ่ม ${rejected.map((f) => f.name).join(', ')}` : ''
    )
    setDragOver(false)
  }

  function removeFile(name: string) {
    setFiles((prev) => prev.filter((f) => f.name !== name))
  }

  // `found[i]` corresponds to the i-th non-blank line of `links` (same
  // trim+filter the server's splitLines does), so removing by that index
  // keeps this in sync with what checkLinks/submitAdd actually see.
  function removeLink(index: number) {
    setLinks((prev) => {
      const lines = prev
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      lines.splice(index, 1)
      return lines.join('\n')
    })
  }

  async function handleSubmit(mode: 'save' | 'analyze') {
    setSubmitting(true)
    setError('')

    try {
      const formData = new FormData()
      formData.set('links', links)
      formData.set('topicId', topicId)
      formData.set('agency', agency)
      formData.set('announcedAt', announcedAt)
      formData.set('replacesRegNo', replacesRegNo)
      for (const file of files) formData.append('files', file)

      const result = await submitAdd(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }

      if (mode === 'analyze' && result.firstFileItemId) {
        router.push(`/review/${result.firstFileItemId}`)
        return
      }

      setSavedItems(result.items)
      setLinks('')
      setFound([])
      setFiles([])
      setBadFiles('')
      setAgency('')
      setAnnouncedAt('')
      setReplacesRegNo('')
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setSubmitting(false)
    }
  }

  const okLinkCount = found.filter((l) => l.ok).length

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
        <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 36px)', lineHeight: 1.35, fontWeight: 700 }}>เพิ่มข้อมูลเข้าคลัง</h1>
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>ใส่ลิงก์ ไฟล์ หรือทั้งสองอย่างพร้อมกันได้</p>
      </div>

      {error ? (
        <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#9B2412' }}>
          {error}
        </p>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(400px, 100%), 1fr))', gap: 24 }}>
        <section
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            padding: 28,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>วางลิงก์หรือข้อมูลอ้างอิง</h2>
          <label htmlFor="links" style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
            หนึ่งบรรทัดต่อหนึ่งรายการ ใส่ลิงก์หรือข้อความอื่นก็ได้ ระบบเทียบให้ว่าเคยเก็บแล้วหรือยัง
          </label>
          <textarea
            id="links"
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            spellCheck={false}
            style={{ ...inputStyle, minHeight: 148, lineHeight: 1.7, resize: 'vertical' }}
          />
          <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {found.map((l, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 14px',
                  background: 'var(--color-surface)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '4px 16px' }}>
                  <span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{l.host}</span>
                  <span style={{ fontSize: 15, fontWeight: 600, color: l.ok ? '#0B6B41' : '#9B2412' }}>{l.note}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeLink(index)}
                  aria-label={`ลบ ${l.host}`}
                  style={{
                    flex: '0 0 auto',
                    minHeight: 44,
                    padding: '0 14px',
                    border: 0,
                    background: 'transparent',
                    color: '#9B2412',
                    fontFamily: 'Sarabun, Tahoma, sans-serif',
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  ลบ
                </button>
              </div>
            ))}
          </div>
        </section>

        <section
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            padding: 28,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>อัปโหลดไฟล์ประกาศ</h2>
          <label
            htmlFor="files"
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              addFiles(e.dataTransfer.files)
            }}
            style={{
              position: 'relative',
              boxSizing: 'border-box',
              minHeight: 180,
              padding: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 20,
              color: 'var(--color-ink)',
              border: `2px dashed ${dragOver ? 'var(--color-primary)' : '#9DB0F5'}`,
              background: dragOver ? '#DCE4FF' : '#F3F6FF',
            }}
          >
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center' }}>
              <span
                style={{
                  marginBottom: 8,
                  width: 52,
                  height: 52,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 16,
                  background: 'var(--color-primary)',
                  color: '#ffffff',
                }}
              >
                +
              </span>
              <span style={{ fontSize: 18, fontWeight: 600 }}>ลากไฟล์มาวาง หรือกดเพื่อเลือก</span>
              <span style={{ fontSize: 15, color: 'var(--color-ink-muted)' }}>PDF, Word, Excel</span>
            </span>
            <input
              ref={fileInputRef}
              id="files"
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx"
              onChange={(e) => {
                addFiles(e.target.files)
                e.target.value = ''
              }}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
            />
          </label>
          <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {files.map((f) => {
              const kind = KIND_LABEL[extOf(f.name)]
              const [bg, fg] = KIND_STYLE[extOf(f.name)] ?? ['#EEF1F6', '#36425A']
              return (
                <div
                  key={f.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '6px 6px 6px 14px',
                    background: 'var(--color-surface)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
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
                    {kind}
                  </span>
                  <span style={{ flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere', fontWeight: 600 }}>
                    {f.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFile(f.name)}
                    aria-label={`เอา ${f.name} ออก`}
                    style={{
                      minHeight: 44,
                      padding: '0 14px',
                      border: 0,
                      background: 'transparent',
                      color: '#9B2412',
                      fontFamily: 'Sarabun, Tahoma, sans-serif',
                      fontSize: 15,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    เอาออก
                  </button>
                </div>
              )
            })}
          </div>
          {badFiles ? (
            <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#9B2412' }}>
              {badFiles}
            </p>
          ) : null}
        </section>
      </div>

      <section
        style={{
          background: '#ffffff',
          borderRadius: 'var(--radius-card)',
          boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>รายละเอียดสำหรับค้นภายหลัง</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="tp" style={{ fontSize: 15, fontWeight: 600 }}>
              ประเภทข้อมูล
            </label>
            <select id="tp" value={topicId} onChange={(e) => setTopicId(e.target.value)} style={inputStyle}>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="ag" style={{ fontSize: 15, fontWeight: 600 }}>
              หน่วยงานที่ออก
            </label>
            <input
              id="ag"
              type="text"
              placeholder="ชื่อหน่วยงาน"
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="dt" style={{ fontSize: 15, fontWeight: 600 }}>
              วันที่ประกาศ
            </label>
            <input
              id="dt"
              type="date"
              value={announcedAt}
              onChange={(e) => setAnnouncedAt(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="rp" style={{ fontSize: 15, fontWeight: 600 }}>
              แทนฉบับเดิม (ถ้ามี)
            </label>
            <input
              id="rp"
              type="text"
              placeholder="เลขทะเบียน เช่น KB-2568-0092"
              value={replacesRegNo}
              onChange={(e) => setReplacesRegNo(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
          พร้อมบันทึก {okLinkCount} รายการ และ {files.length} ไฟล์
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit('save')}
            style={{ ...buttonBase, background: '#E6EAF3', color: 'var(--color-ink)' }}
          >
            บันทึกอย่างเดียว
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit('analyze')}
            style={{ ...buttonBase, background: 'var(--color-primary)', color: '#ffffff' }}
          >
            บันทึกและวิเคราะห์ไฟล์
          </button>
        </div>
      </div>

      {savedItems.length > 0 ? (
        <section
          aria-label="รายการที่เพิ่งบันทึก"
          aria-live="polite"
          style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-card)',
            boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.05)',
            padding: 28,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600, color: '#0B6B41' }}>
            บันทึกสำเร็จ {savedItems.length} รายการ
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {savedItems.map((item) => {
              const [bg, fg] = TYPE_STYLE[item.type]
              return (
                <div
                  key={item.regNo}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '4px 16px',
                    padding: '14px 18px',
                    background: 'var(--color-surface)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <span
                    style={{
                      flex: '0 0 auto',
                      padding: '4px 10px',
                      borderRadius: 10,
                      fontSize: 14,
                      fontWeight: 600,
                      background: bg,
                      color: fg,
                    }}
                  >
                    {TYPE_LABEL[item.type]}
                  </span>
                  <div style={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <strong style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.title}</strong>
                    <span style={{ fontSize: 14, color: 'var(--color-ink-muted)' }}>
                      {item.regNo} · {item.topicName}
                      {item.agency ? ` · ${item.agency}` : ''}
                      {item.announcedAt ? ` · ${formatThaiDate(new Date(item.announcedAt))}` : ''}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}
    </main>
  )
}
