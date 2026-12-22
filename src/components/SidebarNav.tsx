'use client'

import { usePathname } from 'next/navigation'
import Sidebar from '@/components/Sidebar'

// Sidebar itself stays a plain, prop-driven component so it is easy to
// unit test (tests/unit/sidebar.test.tsx renders it with a literal
// `activePath`). This client-only wrapper is the thing that actually
// knows the current route, via `usePathname()`.
export default function SidebarNav() {
  const pathname = usePathname()
  return <Sidebar activePath={pathname} />
}
