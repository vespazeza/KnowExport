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

  test('refuses a key that escapes the storage root on write', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await expect(
      storage.putObject('items/abc/../../../../evil.pdf', Buffer.from('bad'), 'application/pdf')
    ).rejects.toThrow(/escapes the storage root/)
  })

  test('refuses a key that escapes the storage root on read', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await expect(storage.getObject('../../../../etc/passwd')).rejects.toThrow(/escapes the storage root/)
  })

  test('deleteObject removes the file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await storage.putObject('a/b.txt', Buffer.from('hello'), 'text/plain')
    await storage.deleteObject('a/b.txt')
    await expect(storage.getObject('a/b.txt')).rejects.toThrow()
  })

  test('deleteObject on an already-missing key does not throw', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await expect(storage.deleteObject('never/existed.txt')).resolves.toBeUndefined()
  })

  test('refuses a key that escapes the storage root on delete', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'know-export-'))
    const storage = new LocalDiskStorage(dir)
    await expect(storage.deleteObject('../../../../etc/passwd')).rejects.toThrow(/escapes the storage root/)
  })
})
