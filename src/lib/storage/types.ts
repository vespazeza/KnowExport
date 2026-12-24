export interface ObjectStorage {
  putObject(key: string, body: Buffer, contentType: string): Promise<void>
  getObject(key: string): Promise<Buffer>
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string>
  deleteObject(key: string): Promise<void>
}
