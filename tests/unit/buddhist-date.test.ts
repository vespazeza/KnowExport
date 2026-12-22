import { describe, expect, test } from 'vitest'
import { toBuddhistYear, formatThaiDate, formatThaiTime } from '@/lib/buddhist-date'

describe('buddhist-date', () => {
  test('converts CE to BE', () => {
    expect(toBuddhistYear(new Date('2026-12-22T12:00:00Z'))).toBe(2569)
  })

  test('formats a date with Thai abbreviated month and BE year', () => {
    expect(formatThaiDate(new Date('2026-12-22T12:00:00Z'))).toBe('22 ธ.ค. 2569')
  })

  test('crosses the year boundary using Bangkok time, not UTC', () => {
    // 2026-12-31T20:00:00Z is 2027-01-01T03:00 in Asia/Bangkok (UTC+7)
    expect(formatThaiDate(new Date('2026-12-31T20:00:00Z'))).toBe('1 ม.ค. 2570')
  })

  test('formats time as HH:mm in Bangkok time', () => {
    expect(formatThaiTime(new Date('2026-12-22T02:14:00Z'))).toBe('09:14')
  })
})
