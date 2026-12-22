import type { Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'

const SENSITIVE_KEY = /password|token|secret|key$/i

export type AuditInput = {
  userId: string
  action: string
  itemId?: string
  detail?: Record<string, unknown>
}

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, v]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[redacted]' : redactValue(v),
      ])
    )
  }
  return value
}

function redact(detail: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!detail) return detail
  return redactValue(detail) as Record<string, unknown>
}

// Insert-only: this module exports no update or delete helper on purpose.
export async function recordAudit(
  input: AuditInput,
  db: Pick<PrismaClient, 'auditLog'> = prisma
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      itemId: input.itemId,
      detail: redact(input.detail) as Prisma.InputJsonValue | undefined,
    },
  })
}
