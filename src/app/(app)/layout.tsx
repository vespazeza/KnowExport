import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import SidebarNav from '@/components/SidebarNav'
import Logo from '@/components/Logo'
import UserMenu from '@/components/UserMenu'

// Every page behind this layout reads the session cookie to decide whether
// to redirect to /login — that's inherently per-request, so it can't be
// statically prerendered. Opt the whole (app) route group out of Cache
// Components' static optimization instead of fighting it with Suspense.
export const instant = false

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/login')
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap', alignItems: 'stretch' }}>
      <SidebarNav
        logo={<Logo />}
        footer={<UserMenu name={session.user.name ?? ''} role={session.user.role} />}
      />
      <div style={{ flex: '999 1 560px', minWidth: 0 }}>{children}</div>
    </div>
  )
}
