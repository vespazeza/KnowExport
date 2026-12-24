import { S3Client } from '@aws-sdk/client-s3'
import { describe, expect, test, vi } from 'vitest'
import { S3Storage } from '@/lib/storage/s3'

describe('S3Storage', () => {
  test('putObject sends a PutObjectCommand with the right bucket/key/body', async () => {
    const send = vi.fn().mockResolvedValue({})
    const storage = new S3Storage({ send } as any, 'know-export')
    await storage.putObject('a/b.txt', Buffer.from('hi'), 'text/plain')
    const cmd = send.mock.calls[0][0]
    expect(cmd.input).toMatchObject({ Bucket: 'know-export', Key: 'a/b.txt', ContentType: 'text/plain' })
  })

  test('deleteObject sends a DeleteObjectCommand with the right bucket/key', async () => {
    const send = vi.fn().mockResolvedValue({})
    const storage = new S3Storage({ send } as any, 'know-export')
    await storage.deleteObject('a/b.txt')
    const cmd = send.mock.calls[0][0]
    expect(cmd.input).toMatchObject({ Bucket: 'know-export', Key: 'a/b.txt' })
  })

  test('getSignedUrl returns a presigned GET URL', async () => {
    // The presigner needs a real S3Client's internal signing config (region,
    // credentials, endpoint provider) — a bare `{ send: vi.fn() }` double is
    // enough for putObject/getObject (they only call .send()), but not for
    // presigning, which never actually sends a request over the network.
    const client = new S3Client({
      region: 'us-east-1',
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
      endpoint: 'http://localhost:1',
      forcePathStyle: true,
    })
    const storage = new S3Storage(client, 'know-export')
    const url = await storage.getSignedUrl('a/b.txt', 60)
    expect(typeof url).toBe('string')
    expect(url).toContain('a/b.txt')
  })
})
