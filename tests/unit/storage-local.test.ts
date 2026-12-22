import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { LocalDiskStorage } from '@/lib/storage/local'

describe('LocalDiskStorage', () => {
  test('round-trips bytes through put/get', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await storage.putObject('a/b.txt', Buffer.from('hello'), 'text/plain')
    expect((await storage.getObject('a/b.txt')).toString()).toBe('hello')
    expect(readFileSync(join(dir, 'a', 'b.txt'), 'utf8')).toBe('hello')
  })

  test('a signed URL embeds a verifiable, time-limited token', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await storage.putObject('a/b.txt', Buffer.from('hello'), 'text/plain')
    const url = await storage.getSignedUrl('a/b.txt', 60)
    expect(url).toMatch(/^\/api\/files\/a\/b\.txt\?exp=\d+&sig=[0-9a-f]+$/)
  })
})
