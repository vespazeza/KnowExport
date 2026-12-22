import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import type { PrismaClient, Role } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { recordAudit } from '@/lib/audit'

type AuthorizedUser = { id: string; name: string; email: string; role: Role }

export async function authorizeCredentials(
  db: Pick<PrismaClient, 'user'>,
  email: string,
  password: string
): Promise<AuthorizedUser | null> {
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } })
  if (!user) return null

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) return null

  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'อีเมล', type: 'email' },
        password: { label: 'รหัสผ่าน', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null
        return authorizeCredentials(prisma, credentials.email, credentials.password)
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as AuthorizedUser).id
        token.role = (user as AuthorizedUser).role
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id
        session.user.role = token.role
      }
      return session
    },
  },
  events: {
    async signIn({ user }) {
      await recordAudit({ userId: (user as AuthorizedUser).id, action: 'เข้าสู่ระบบ' })
    },
  },
}
