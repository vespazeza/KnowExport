import { describe, expect, test } from 'vitest'
import { prisma } from '@/lib/prisma'
import { generateRegNo } from '@/lib/reg-no'

describe('generateRegNo', () => {
  test('produces sequential numbers within a year', async () => {
    const a = await prisma.$transaction((tx) => generateRegNo(tx))
    const b = await prisma.$transaction((tx) => generateRegNo(tx))
    const [, yearA, seqA] = a.split('-')
    const [, yearB, seqB] = b.split('-')
    expect(yearA).toBe(yearB)
    expect(Number(seqB)).toBe(Number(seqA) + 1)
  })

  test('never produces a duplicate under real concurrency', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => prisma.$transaction((tx) => generateRegNo(tx)))
    )
    expect(new Set(results).size).toBe(20)
  })
})
