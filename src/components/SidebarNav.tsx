'use client'

import { usePathname } from 'next/navigation'
import type { Role } from '@prisma/client'
import Sidebar from '@/components/Sidebar'

// Sidebar itself stays a plain, prop-driven component so it is easy to
// unit test (tests/unit/sidebar.test.tsx renders it with a literal
// `activePath`). This client-only wrapper is the thing that actually
// knows the current route, via `usePathname()`. `logo` is rendered by a
// server component (it reads a server-only env var) and passed in as a
// prop — a Server Component can be passed as children/props into a
// Client Component, just not imported directly by one.
export default function SidebarNav({
  role,
  logo,
  footer,
}: {
  role?: Role
  logo?: React.ReactNode
  footer?: React.ReactNode
}) {
  const pathname = usePathname()
  return <Sidebar activePath={pathname} role={role} logo={logo} footer={footer} />
}
