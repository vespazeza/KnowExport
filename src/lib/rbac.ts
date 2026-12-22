import type { Role } from '@prisma/client'

export const canAccess = (role: Role, allowed: Role[]): boolean => role === 'ADMIN' || allowed.includes(role)
