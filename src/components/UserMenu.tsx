'use client'

import { signOut } from 'next-auth/react'
import type { Role } from '@prisma/client'

const ROLE_LABEL: Record<Role, string> = {
  STAFF: 'เจ้าหน้าที่',
  REVIEWER: 'ผู้ตรวจ',
  ADMIN: 'ผู้ดูแล',
}

export default function UserMenu({ name, role }: { name: string; role: Role }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 10px' }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>{name}</span>
        <span style={{ fontSize: 13, color: 'var(--color-ink-muted)' }}>{ROLE_LABEL[role]}</span>
      </div>
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: '/login' })}
        style={{
          minHeight: 44,
          padding: '0 14px',
          border: 0,
          borderRadius: 'var(--radius-control)',
          background: 'transparent',
          color: '#9B2412',
          fontFamily: 'Anuphan, Tahoma, sans-serif',
          fontSize: 15,
          fontWeight: 600,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        ออกจากระบบ
      </button>
    </div>
  )
}
