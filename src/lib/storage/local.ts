import { createHmac } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ObjectStorage } from './types'

export class LocalDiskStorage implements ObjectStorage {
  constructor(private readonly root: string) {}

  async putObject(key: string, body: Buffer): Promise<void> {
    const path = join(this.root, key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, body)
  }

  async getObject(key: string): Promise<Buffer> {
    return readFile(join(this.root, key))
  }

  async getSignedUrl(key: string, expiresInSeconds: number): Promise<string> {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds
    const sig = createHmac('sha256', process.env.FILE_SIGNING_SECRET ?? '')
      .update(`${key}:${exp}`)
      .digest('hex')
    return `/api/files/${key}?exp=${exp}&sig=${sig}`
  }
}
