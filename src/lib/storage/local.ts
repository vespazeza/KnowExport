import { createHmac } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { getFileSigningSecret } from '@/lib/file-signing'
import type { ObjectStorage } from './types'

export class LocalDiskStorage implements ObjectStorage {
  constructor(private readonly root: string) {}

  // Resolves `key` against the storage root and rejects anything that
  // escapes it (e.g. `../../../../etc/passwd`). Callers should already be
  // passing server-derived keys (see createFileItem), but this driver must
  // be safe on its own — it's the actual filesystem boundary.
  private resolvePath(key: string): string {
    const root = resolve(this.root)
    const path = resolve(root, key)
    const rel = relative(root, path)
    if (rel.startsWith('..') || rel === '') {
      throw new Error(`storage key escapes the storage root: ${key}`)
    }
    return path
  }

  async putObject(key: string, body: Buffer): Promise<void> {
    const path = this.resolvePath(key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, body)
  }

  async getObject(key: string): Promise<Buffer> {
    return readFile(this.resolvePath(key))
  }

  async deleteObject(key: string): Promise<void> {
    try {
      await unlink(this.resolvePath(key))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }

  async getSignedUrl(key: string, expiresInSeconds: number): Promise<string> {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds
    const sig = createHmac('sha256', getFileSigningSecret())
      .update(`${key}:${exp}`)
      .digest('hex')
    return `/api/files/${key}?exp=${exp}&sig=${sig}`
  }
}
