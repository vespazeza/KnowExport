import type { Role } from '@prisma/client'

type NavItem = {
  href: string
  label: string
  icon: React.ReactNode
}

type NavGroup = {
  label: string | null
  items: NavItem[]
}

const SETTINGS_NAV_ITEM: NavItem = {
  href: '/settings',
  label: 'ตั้งค่า',
  icon: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v2.4M12 18.6V21M4.4 7l2 1.2M17.6 15.8l2 1.2M4.4 17l2-1.2M17.6 8.2l2-1.2M3 12h2.4M18.6 12H21" />
    </>
  ),
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'จัดการข้อมูล',
    items: [
      {
        href: '/',
        label: 'คลังข้อมูล',
        icon: <path d="M4 5h5v14H4zM9 5h5v14H9zM15.2 6.2l3.9-1 3 13-3.9 1z" />,
      },
      {
        href: '/add',
        label: 'เพิ่มข้อมูล',
        icon: <path d="M12 5v14M5 12h14" />,
      },
      {
        href: '/review',
        label: 'ตรวจสรุป',
        icon: <path d="M9 5H5v15h14V5h-4M9 3h6v4H9zM8.5 13.5l2.5 2.5 4.5-5" />,
      },
    ],
  },
  {
    label: 'เผยแพร่และติดตาม',
    items: [
      {
        href: '/publish',
        label: 'สื่อประชาสัมพันธ์',
        icon: <path d="M4 10v4h3l9 4.5v-13L7 10zM7 14l1.5 5.5H11L9.8 15.4M19.5 9.5a4 4 0 0 1 0 5" />,
      },
      {
        href: '/history',
        label: 'ประวัติ',
        icon: (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7v5l3.5 2" />
          </>
        ),
      },
      {
        href: '/develop',
        label: 'สิ่งที่ต้องพัฒนา',
        icon: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />,
      },
    ],
  },
]

function isActive(activePath: string, href: string): boolean {
  if (href === '/') return activePath === '/'
  return activePath === href || activePath.startsWith(href + '/')
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <a
      href={item.href}
      aria-current={active ? 'page' : undefined}
      style={{
        boxSizing: 'border-box',
        minHeight: 44,
        padding: '0 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderRadius: 'var(--radius-control)',
        fontSize: 16,
        fontWeight: active ? 600 : 500,
        textDecoration: 'none',
        color: active ? '#ffffff' : '#E3B6C4',
        background: active ? '#3A1322' : 'transparent',
      }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ flex: '0 0 auto' }}
      >
        {item.icon}
      </svg>
      {item.label}
    </a>
  )
}

export default function Sidebar({
  activePath,
  role,
  logo,
  footer,
}: {
  activePath: string
  role?: Role
  logo?: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <aside
      className="side"
      style={{
        flex: '1 1 236px',
        boxSizing: 'border-box',
        padding: '28px 16px',
        background: '#1F0B13',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
      }}
    >
      {logo ? <div style={{ padding: '0 10px' }}>{logo}</div> : null}
      <nav aria-label="เมนูหลัก" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label ?? 'ungrouped'} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {group.label ? (
              <span
                style={{
                  padding: '0 14px',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#8C5D6C',
                }}
              >
                {group.label}
              </span>
            ) : null}
            {group.items.map((item) => (
              <NavLink key={item.href} item={item} active={isActive(activePath, item.href)} />
            ))}
          </div>
        ))}
        {role === 'ADMIN' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 12, borderTop: '1px solid #3A1322' }}>
            <NavLink item={SETTINGS_NAV_ITEM} active={isActive(activePath, SETTINGS_NAV_ITEM.href)} />
          </div>
        ) : null}
      </nav>
      {footer ? <div style={{ marginTop: 'auto' }}>{footer}</div> : null}
    </aside>
  )
}
