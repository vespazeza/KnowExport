import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

export const isProtectedPath = (pathname: string): boolean =>
  pathname !== '/login' &&
  !pathname.startsWith('/login/') &&
  pathname !== '/register' &&
  !pathname.startsWith('/register/') &&
  pathname !== '/api/auth' &&
  !pathname.startsWith('/api/auth/') &&
  // Liveness check for orchestration/load-balancer probes — these never
  // carry a session cookie, so gating it behind login would make every
  // health check report the app as down.
  pathname !== '/api/health'

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (!isProtectedPath(pathname)) {
    return NextResponse.next()
  }

  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })

  if (!token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}
