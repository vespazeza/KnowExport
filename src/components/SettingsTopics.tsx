'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createTopic, updateTopic, deleteTopic, setTopicActive } from '@/app/(app)/settings/actions'

export type SettingsTopic = { id: string; name: string; description: string | null; active: boolean; count: number }

const inputStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  minHeight: 44,
  padding: '8px 12px',
  border: '1px solid #7D889B',
  borderRadius: 'var(--radius-control)',
  background: '#ffffff',
  color: 'var(--color-ink)',
  fontFamily: 'Sarabun, Tahoma, sans-serif',
  fontSize: 16,
}

const buttonBase: React.CSSProperties = {
  boxSizing: 'border-box',
  minHeight: 44,
  padding: '0 16px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  border: 0,
  borderRadius: 'var(--radius-control)',
  fontFamily: 'Sarabun, Tahoma, sans-serif',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
}

export default function SettingsTopics({ topics }: { topics: SettingsTopic[] }) {
  const router = useRouter()
  const [newName, setNewName] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingDescription, setEditingDescription] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  async function handleCreate() {
    setError('')
    try {
      const result = await createTopic(newName, newDescription)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setNewName('')
      setNewDescription('')
      router.refresh()
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    }
  }

  async function handleRename(id: string) {
    setError('')
    setBusyId(id)
    try {
      const result = await updateTopic(id, editingName, editingDescription)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setEditingId(null)
      router.refresh()
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggle(topic: SettingsTopic) {
    setError('')
    setBusyId(topic.id)
    try {
      const result = await setTopicActive(topic.id, !topic.active)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    setError('')
    setBusyId(id)
    try {
      const result = await deleteTopic(id)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setBusyId(null)
    }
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
        <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.35, fontWeight: 700 }}>ตั้งค่า</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: 'var(--color-ink-muted)' }}>จัดการประเภทข้อมูล</p>
      </div>

      {error ? (
        <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#9B2412' }}>
          {error}
        </p>
      ) : null}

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
        <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>ประเภทข้อมูล</h2>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <input
            type="text"
            aria-label="ชื่อประเภทข้อมูลใหม่"
            placeholder="ชื่อประเภทข้อมูลใหม่"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ ...inputStyle, flex: '1 1 260px' }}
          />
          <textarea
            aria-label="รายละเอียดข้อมูลที่ติดตาม"
            placeholder="รายละเอียดข้อมูลที่ติดตาม (ถ้ามี)"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            style={{ ...inputStyle, flex: '2 1 320px', minHeight: 44, lineHeight: 1.5, resize: 'vertical' }}
          />
          <button type="button" onClick={handleCreate} style={{ ...buttonBase, background: 'var(--color-primary)', color: '#ffffff' }}>
            เพิ่ม
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {topics.map((topic) => {
            const busy = busyId === topic.id
            return (
              <div
                key={topic.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px 16px',
                  padding: '12px 16px',
                  background: 'var(--color-surface)',
                  borderRadius: 'var(--radius-control)',
                  opacity: topic.active ? 1 : 0.6,
                }}
              >
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  {editingId === topic.id ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <input
                          type="text"
                          aria-label={`แก้ชื่อ ${topic.name}`}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          style={{ ...inputStyle, flex: '1 1 160px' }}
                        />
                      </div>
                      <textarea
                        aria-label={`แก้รายละเอียด ${topic.name}`}
                        placeholder="รายละเอียดข้อมูลที่ติดตาม (ถ้ามี)"
                        value={editingDescription}
                        onChange={(e) => setEditingDescription(e.target.value)}
                        style={{ ...inputStyle, minHeight: 44, lineHeight: 1.5, resize: 'vertical' }}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRename(topic.id)}
                          style={{ ...buttonBase, background: 'var(--color-primary)', color: '#ffffff' }}
                        >
                          บันทึก
                        </button>
                        <button type="button" onClick={() => setEditingId(null)} style={{ ...buttonBase, background: '#E6EAF3', color: 'var(--color-ink)' }}>
                          ยกเลิก
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <strong style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                        {topic.name}
                        {!topic.active ? <span style={{ marginLeft: 8, fontSize: 14, fontWeight: 500, color: 'var(--color-ink-muted)' }}>(ปิดใช้งาน)</span> : null}
                      </strong>
                      {topic.description ? (
                        <span style={{ display: 'block', fontSize: 14, color: 'var(--color-ink-muted)', overflowWrap: 'anywhere' }}>
                          {topic.description}
                        </span>
                      ) : null}
                    </>
                  )}
                </div>
                <span style={{ flex: '0 0 auto', fontSize: 14, color: 'var(--color-ink-muted)' }}>{topic.count} รายการ</span>
                {editingId === topic.id ? null : (
                  <div style={{ flex: '0 0 auto', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditingId(topic.id)
                        setEditingName(topic.name)
                        setEditingDescription(topic.description ?? '')
                      }}
                      style={{ ...buttonBase, background: '#E6EAF3', color: 'var(--color-ink)' }}
                    >
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(topic)}
                      style={{ ...buttonBase, background: '#E6EAF3', color: 'var(--color-ink)' }}
                    >
                      {topic.active ? 'ปิดการใช้งาน' : 'เปิดการใช้งาน'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || topic.count > 0}
                      title={topic.count > 0 ? 'มีรายการผูกอยู่ ปิดการใช้งานแทนได้' : undefined}
                      onClick={() => handleDelete(topic.id)}
                      style={{
                        ...buttonBase,
                        background: topic.count > 0 ? '#E6EAF3' : '#FDE7E3',
                        color: topic.count > 0 ? 'var(--color-ink-muted)' : '#9B2412',
                        cursor: topic.count > 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      ลบ
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </main>
  )
}
