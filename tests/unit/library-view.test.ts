import { describe, expect, test } from 'vitest'
import { buildFilters } from '@/components/LibraryView'

describe('buildFilters', () => {
  test('builds a filters object only from non-empty fields', () => {
    expect(buildFilters({ q: '', topicId: 't1', type: '', status: '' })).toEqual({ topicId: 't1' })
    expect(buildFilters({ q: 'คำค้น', topicId: '', type: 'PDF', status: '' })).toEqual({ q: 'คำค้น', type: 'PDF' })
  })
})
