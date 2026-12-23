import { S3Client } from '@aws-sdk/client-s3'
import { LocalDiskStorage } from './local'
import { S3Storage } from './s3'
import type { ObjectStorage } from './types'

export type { ObjectStorage }

export function getStorage(): ObjectStorage {
  if (process.env.STORAGE_DRIVER === 's3') {
    const client = new S3Client({
      region: 'us-east-1',
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY!,
        secretAccessKey: process.env.S3_SECRET_KEY!,
      },
    })
    return new S3Storage(client, process.env.S3_BUCKET!)
  }

  return new LocalDiskStorage(process.env.STORAGE_LOCAL_DIR ?? './.data/storage')
}
